#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PKG_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CERT_NAME="dsh-cua-local"
BUNDLE_ID="com.deepseek.cua-native"
KEYCHAIN="$HOME/Library/Keychains/dsh-signing.keychain-db"
KEYCHAIN_PASS="dsh-sign"

# 确保专用钥匙串始终处于解锁且信任 codesign 的状态（免弹窗）
if [ -f "$KEYCHAIN" ]; then
  security unlock-keychain -p "$KEYCHAIN_PASS" "$KEYCHAIN" 2>/dev/null || true
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$KEYCHAIN_PASS" "$KEYCHAIN" 2>/dev/null || true
fi

sign_file() {
  local target="$1"
  if [ -f "$target" ]; then
    echo "🔑 Signing $target with identity [$CERT_NAME] and identifier [$BUNDLE_ID]..."
    codesign -f -s "$CERT_NAME" --identifier "$BUNDLE_ID" "$target"
  fi
}

if [ $# -gt 0 ]; then
  for file in "$@"; do
    sign_file "$file"
  done
else
  # Default paths
  sign_file "$PKG_ROOT/native/.build/out/Products/Release/dsh-cua-native"
  sign_file "$PKG_ROOT/native/.build/release/dsh-cua-native"

  # Also sign any binaries inside .build/prepared if they exist
  if [ -d "$PKG_ROOT/native/.build/prepared" ]; then
    find "$PKG_ROOT/native/.build/prepared" -type f -name "dsh-cua-native" | while read -r f; do
      sign_file "$f"
    done
  fi
fi

echo "✅ dsh-cua-native code signing complete."
