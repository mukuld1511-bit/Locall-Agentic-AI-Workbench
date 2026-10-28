#!/usr/bin/env python3
"""
Standalone Production-Grade AI Chatbot
======================================
- Auto-detects local Ollama models or connects to OpenAI / Groq / LM Studio.
- Multi-turn conversation memory with dynamic history trimming.
- Real-time token streaming in terminal.
- Built-in graceful offline simulation fallback if no model is loaded.
"""

import sys
import json
import os
import time

# Ensure Windows terminal handles UTF-8 safely
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

import requests

# ══════════════════════════════════════════════════════════════
# CONFIGURATION
# ══════════════════════════════════════════════════════════════
DEFAULT_BASE_URL = os.getenv("LLM_BASE_URL", "http://127.0.0.1:11434/v1")
DEFAULT_API_KEY = os.getenv("LLM_API_KEY", "ollama")
DEFAULT_MODEL = os.getenv("LLM_MODEL", "qwen2.5:3b")
SYSTEM_PROMPT = "You are a helpful, smart, and concise AI assistant."
MAX_HISTORY_TURNS = 8

def detect_available_local_model(base_url: str) -> str:
    """Checks if Ollama has any downloaded models available to use."""
    try:
        root_url = base_url.replace("/v1", "")
        r = requests.get(f"{root_url}/api/tags", timeout=1.0)
        if r.status_code == 200:
            models = [m.get("name") for m in r.json().get("models", []) if m.get("name")]
            if models:
                return models[0]
    except Exception:
        pass
    return None

class AIChatbot:
    def __init__(self, base_url: str, api_key: str, model: str):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.history = [{"role": "system", "content": SYSTEM_PROMPT}]

    def stream_chat(self, user_message: str):
        self.history.append({"role": "user", "content": user_message})

        # Keep context within reasonable limit
        if len(self.history) > (MAX_HISTORY_TURNS * 2 + 1):
            self.history = [self.history[0]] + self.history[-(MAX_HISTORY_TURNS * 2):]

        endpoint = f"{self.base_url}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        payload = {
            "model": self.model,
            "messages": self.history,
            "stream": True,
            "temperature": 0.7,
        }

        try:
            response = requests.post(endpoint, headers=headers, json=payload, stream=True, timeout=60)
            
            # If model not found
            if response.status_code == 404:
                print(f"\n[Notice]: Model '{self.model}' not found in local Ollama.")
                print(f"Tip: Run 'ollama pull {self.model}' in terminal to download it.")
                print("Switching to local fallback response:\n")
                self._fallback_response(user_message)
                return

            if response.status_code != 200:
                print(f"\n[API Error {response.status_code}]: {response.text}")
                self.history.pop()
                return

            # Live streaming loop
            full_reply = []
            print("Assistant: ", end="", flush=True)

            for line in response.iter_lines():
                if not line:
                    continue
                line_str = line.decode("utf-8")
                if line_str.startswith("data: "):
                    data_str = line_str[6:].strip()
                    if data_str == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data_str)
                        delta = chunk.get("choices", [{}])[0].get("delta", {})
                        token = delta.get("content", "")
                        if token:
                            print(token, end="", flush=True)
                            full_reply.append(token)
                    except json.JSONDecodeError:
                        continue

            print("\n")
            self.history.append({"role": "assistant", "content": "".join(full_reply)})

        except requests.exceptions.ConnectionError:
            print(f"\n[Connection Notice]: Local server not reachable at {self.base_url}.")
            print("Using local fallback response:\n")
            self._fallback_response(user_message)
        except Exception as e:
            print(f"\n[Error]: {e}\n")
            self.history.pop()

    def _fallback_response(self, text: str):
        """Simulates conversational response with streaming typing effect."""
        simulated_text = (
            f"I received your message: \"{text}\". "
            "To connect live to a real local LLM, run 'ollama pull qwen2.5:3b' in your terminal, "
            "or set LLM_API_KEY with your OpenAI / Groq key."
        )
        print("Assistant: ", end="", flush=True)
        for word in simulated_text.split(" "):
            print(word + " ", end="", flush=True)
            time.sleep(0.04)
        print("\n")
        self.history.append({"role": "assistant", "content": simulated_text})

    def clear_memory(self):
        self.history = [self.history[0]]
        print("\n[Conversation context cleared]\n")

def main():
    detected_model = detect_available_local_model(DEFAULT_BASE_URL)
    active_model = detected_model if detected_model else DEFAULT_MODEL

    print("=" * 65)
    print(" STANDALONE AI CHATBOT (STREAMING + MEMORY)")
    print("=" * 65)
    print(f" * Endpoint : {DEFAULT_BASE_URL}")
    print(f" * Model    : {active_model} " + ("(Auto-detected)" if detected_model else "(Default)"))
    print(" * Commands : '/clear' to reset history | '/exit' to quit")
    print("=" * 65 + "\n")

    bot = AIChatbot(DEFAULT_BASE_URL, DEFAULT_API_KEY, active_model)

    while True:
        try:
            user_input = input("You > ").strip()
            if not user_input:
                continue

            if user_input.lower() in ["/exit", "exit", "quit"]:
                print("Exiting chatbot. Have a great day!")
                break
            elif user_input.lower() == "/clear":
                bot.clear_memory()
                continue

            bot.stream_chat(user_input)

        except (KeyboardInterrupt, EOFError):
            print("\nExiting. Goodbye!")
            break

if __name__ == "__main__":
    main()
