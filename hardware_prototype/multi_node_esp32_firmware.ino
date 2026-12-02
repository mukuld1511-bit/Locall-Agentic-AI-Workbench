/*
 * ==============================================================================
 * SOVEREIGN INDUSTRIAL MULTI-NODE WIRELESS FIRMWARE (ESP32)
 * Designed for Multi-Node Interlock Mesh (PUMP_301A, COMPRESSOR_102, BLOWER_401)
 *
 * Hardware Peripherals:
 *  - PIN 12: Dual-Channel Safety Relay (Physical Cutoff)
 *  - PIN 13: Vibration Motor / Piezo Dynamic Load
 *  - PIN 25: GREEN LED (Normal / Authorized Operation)
 *  - PIN 26: RED LED (Security Breach / Access Denied / Interlock Trip)
 *  - PIN 27: BLUE LED (Wi-Fi Rx / Packet Processing)
 * ==============================================================================
 */

#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>

// Wi-Fi Credentials (Connect to mobile hotspot or router)
const char* ssid = "SOVEREIGN_SCADA_WIFI";
const char* password = "Password@123!";

// Node Configuration (Change NODE_ID for each of the 3 ESP32 boards)
#define NODE_ID "PUMP_301A" // Node 1: PUMP_301A, Node 2: COMPRESSOR_102, Node 3: BLOWER_401

// Pin Definitions
#define RELAY_PIN 12
#define VIBRATION_MOTOR_PIN 13
#define LED_GREEN 25
#define LED_RED 26
#define LED_BLUE 27

WebServer server(80);
bool isRunning = true;

void setup() {
  Serial.begin(115200);

  pinMode(RELAY_PIN, OUTPUT);
  pinMode(VIBRATION_MOTOR_PIN, OUTPUT);
  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(LED_BLUE, OUTPUT);

  // Normal Running State: Green ON, Relay Active, Vibration Motor Spinning
  digitalWrite(RELAY_PIN, HIGH);
  digitalWrite(VIBRATION_MOTOR_PIN, HIGH);
  digitalWrite(LED_GREEN, HIGH);
  digitalWrite(LED_RED, LOW);
  digitalWrite(LED_BLUE, LOW);

  // Connect to Wi-Fi Subnet
  WiFi.begin(ssid, password);
  Serial.print("Connecting to Field Gateway Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    digitalWrite(LED_BLUE, !digitalRead(LED_BLUE));
    Serial.print(".");
  }
  digitalWrite(LED_BLUE, LOW);
  Serial.println("\n[+] Wi-Fi Connected! IP Address: ");
  Serial.println(WiFi.localIP());

  // Setup REST Endpoints
  server.on("/api/node/actuate", HTTP_POST, handleActuate);
  server.on("/api/node/alarm", HTTP_POST, handleAlarm);
  server.on("/api/node/status", HTTP_GET, handleStatus);

  server.begin();
  Serial.println("[*] HTTP Server Ready for Gateway Dispatches.");
}

void loop() {
  server.handleClient();
}

// 1. Authorized Action from Laptop via Raspberry Pi Gateway
void handleActuate() {
  digitalWrite(LED_BLUE, HIGH);
  delay(150);
  digitalWrite(LED_BLUE, LOW);

  if (!server.hasArg("plain")) {
    server.send(400, "application/json", "{\"error\":\"Missing body\"}");
    return;
  }

  StaticJsonDocument<256> doc;
  deserializeJson(doc, server.arg("plain"));
  const char* action = doc["action"];

  Serial.print("[!] Authorized Command Received: ");
  Serial.println(action);

  if (String(action) == "EMERGENCY_SHUTDOWN" || String(action) == "STOP" || String(action) == "TRIP") {
    // Mechanical Trip Execution
    digitalWrite(RELAY_PIN, LOW);            // Open circuit
    digitalWrite(VIBRATION_MOTOR_PIN, LOW);  // Stop vibration physically
    digitalWrite(LED_GREEN, LOW);            // Green off
    digitalWrite(LED_RED, HIGH);             // Red solid on
    isRunning = false;
  } else if (String(action) == "START" || String(action) == "RESET") {
    // Machine Restart
    digitalWrite(RELAY_PIN, HIGH);
    digitalWrite(VIBRATION_MOTOR_PIN, HIGH);
    digitalWrite(LED_GREEN, HIGH);
    digitalWrite(LED_RED, LOW);
    isRunning = true;
  }

  server.send(200, "application/json", "{\"status\":\"ACTUATED\",\"node\":\"" NODE_ID "\"}");
}

// 2. Unauthorized Attempt / Policy Violation (Red Flash Warning)
void handleAlarm() {
  Serial.println("[🚨] SECURITY ALARM: Unauthorized user attempted actuation!");
  
  // Rapid 5-pulse Red Warning without tripping the actual running machine
  for (int i = 0; i < 5; i++) {
    digitalWrite(LED_RED, HIGH);
    delay(100);
    digitalWrite(LED_RED, LOW);
    delay(100);
  }
  // Restore green if still running
  digitalWrite(LED_GREEN, isRunning ? HIGH : LOW);

  server.send(200, "application/json", "{\"status\":\"ALARM_DISPLAYED\",\"node\":\"" NODE_ID "\"}");
}

void handleStatus() {
  String resp = "{\"node_id\":\"" NODE_ID "\",\"running\":" + String(isRunning ? "true" : "false") + "}";
  server.send(200, "application/json", resp);
}
