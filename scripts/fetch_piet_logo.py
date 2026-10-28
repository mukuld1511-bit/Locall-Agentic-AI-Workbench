import urllib.request
import re
import os

url = "https://www.piet.co.in"
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
req = urllib.request.Request(url, headers=headers)

with urllib.request.urlopen(req, timeout=10) as r:
    html = r.read().decode("utf-8", errors="ignore")
    found = re.findall(r'(https?://[^\s"\'<>]*(?:removebg|logo|piet)[^\s"\'<>]*(?:\.png|\.jpg|\.webp))', html, re.I)
    print("All images:", found)
    # The first one is WhatsApp_Image_2025-10-09_at_6.13.58_PM__5_-removebg-preview.png which is the PIET header logo
    for l in found:
        if "removebg" in l or "piet" in l.lower():
            print("Trying:", l)
            try:
                urllib.request.urlretrieve(l, "piet_logo.png")
                print("Downloaded successfully:", l, os.path.getsize("piet_logo.png"))
                break
            except Exception as e:
                print("Failed:", e)
