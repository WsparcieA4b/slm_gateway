#!/usr/bin/env bash
set -euo pipefail
 
# if [[ ! -f "$MODEL" ]]; then
#   echo "Model not found: $MODEL" >&2
#   exit 1
# fi

 
#ten najlepszy Qwen wg Gemini do zadań tekstowych!
# ~4,0–4,5 GB RAM i CPOU!	Ten sam lekki model, ale w wyższej precyzji (8-bit). 
#exec llama-server -hf Qwen/Qwen2.5-3B-Instruct-GGUF:Q8_0   --alias qwen-local  --host 127.0.0.1 --port 8080 --ctx-size 8192


#najlepszy kandydat w budżecie do 10 GB
# ~6,0–9,5 GB	
# Maksimum jakości w budżecie 10 GB. Wyraźnie lepiej radzi sobie ze złożonymi opisami awarii i rozróżnianiem priorytetów (medium vs high),
# ale na 6-rdzeniowym CPU będzie zauważalnie wolniejszy niż klasa 3B.
# Dla Qwen3.5-9B w GGUF korzysta się ze sprawdzonych repozytoriów kwantyzacji społecznościowych/oficjalnych
#exec llama-server -hf lmstudio-community/Qwen3.5-9B-GGUF:Q4_K_M --alias qwen-local --host 127.0.0.1 --port 8080 --ctx-size 8192


#doradzony prze Clauda jako mniejszy ($B zamiast 9B)
#do sprawdzenia ...
exec llama-server -hf bartowski/Qwen_Qwen3.5-4B-GGUF:Q4_K_M --alias qwen-local --host 127.0.0.1 --port 8080 --ctx-size 8192  --threads 6 --parallel 1 --no-mmproj