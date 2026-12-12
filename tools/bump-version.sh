#!/bin/sh
# Tarayıcı önbelleğini aşmak için tüm sayfa ve modül bağlantılarındaki ?v=N sürümünü birer artırır.
# Kullanım: sh tools/bump-version.sh
cd "$(dirname "$0")/.." || exit 1
cur=$(grep -o 'style.css?v=[0-9]*' index.html | head -1 | sed 's/.*v=//')
next=$((cur + 1))
sed -i "s/?v=$cur\([\"']\)/?v=$next\1/g" ./*.html js/*.js
echo "v$cur -> v$next"
