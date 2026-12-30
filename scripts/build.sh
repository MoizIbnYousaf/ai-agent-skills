#!/usr/bin/env bash
# Builds the program and puts it where npm/cli.js looks for it: npm/<platform>-<arch>/ai-agent-skills
#
#   scripts/build.sh                          for this machine
#   scripts/build.sh linux-x64 linux-arm64    for others
#   scripts/build.sh --stand-in [...]         test/stand-in, into its own npm/, to test what is around the program
#
# Needs Blood and Clang. An Apple silicon Mac builds for macOS and Linux, Linux for Linux, Windows for Windows.
# Building for Linux also needs ld.lld: `brew install lld` or `apt install lld`.
set -euo pipefail
cd "$(dirname "$0")/.."

package=.
if [ "${1-}" = --stand-in ]; then
  package=test/stand-in
  shift
fi

if [ $# = 0 ]; then
  case "$(uname -sm)" in
    'Darwin arm64') set -- darwin-arm64 ;;
    'Linux x86_64') set -- linux-x64 ;;
    'Linux aarch64') set -- linux-arm64 ;;
    MINGW*x86_64 | MSYS*x86_64) set -- win32-x64 ;;
    *) echo "There is no Blood compiler for $(uname -sm)." >&2 && exit 1 ;;
  esac
fi

# Sets sysroot to a folder with musl, which static Linux programs are linked with. It comes from Rust's archive for such
# programs: the same file for every machine that builds, at an address that stays. Not for use in $(...), where Bash goes
# on after a failure, such as an archive with another hash.
musl() {
  local arch=$1 sha256=$2 version=1.101.0
  local name=rust-std-$version-$arch-unknown-linux-musl
  local folder=${XDG_CACHE_HOME:-$HOME/.cache}/ai-agent-skills-build/$name
  command -v ld.lld >/dev/null || { echo 'Building for Linux needs ld.lld.' >&2 && exit 1; }
  if [ ! -d "$folder" ]; then
    local new lib from
    mkdir -p "$(dirname "$folder")"
    new=$(mktemp -d "$folder.XXXXXX")
    curl -fsSL --retry 3 -o "$new/archive" "https://static.rust-lang.org/dist/$name.tar.xz"
    echo "$sha256  $new/archive" | shasum -a 256 -c -
    tar -xJf "$new/archive" -C "$new" --strip-components 5 "$name/rust-std-$arch-unknown-linux-musl/lib/rustlib"
    lib=$new/usr/lib/$arch-linux-musl
    mkdir -p "$lib"
    from=$new/lib
    cp "$from"/self-contained/{crt1,crti,crtn,crtend}.o "$from/self-contained/libc.a" "$lib"
    # Clang asks for GCC's names. Rust's compiler_builtins has the same functions, and musl keeps libm in libc.
    cp "$from/self-contained/crtbegin.o" "$lib/crtbeginT.o"
    cp "$from"/libcompiler_builtins-*.rlib "$lib/libgcc.a"
    printf '!<arch>\n' | tee "$lib/libm.a" >"$lib/libgcc_eh.a"
    rm -r "$new/archive" "$from"
    mv "$new" "$folder"
  fi
  sysroot=$folder
}

for platform; do
  out=$PWD/$package/npm/$platform/ai-agent-skills
  sysroot=
  case $platform in
    darwin-arm64) target=aarch64-apple-darwin ;;
    darwin-x64) target=x86_64-apple-darwin ;;
    linux-x64)
      target=x86_64-unknown-linux-musl
      musl x86_64 51845309afbdfe1f5b4139f82c9843ad848ad3f909a54feb7ed5f5d28f60d368
      ;;
    linux-arm64)
      target=aarch64-unknown-linux-musl
      musl aarch64 3202ef1435128e17bfea24abbd542467c1028b9769682b9868f0142b37c85b74
      ;;
    win32-x64)
      target=x86_64-pc-windows-msvc
      out+=.exe
      # Puts Microsoft's vcruntime140.dll into the program, as not every Windows has it. Its linker reads this variable.
      export LINK='-nodefaultlib:libucrt libcmt.lib libvcruntime.lib'
      ;;
    *) echo "Unknown platform $platform." >&2 && exit 1 ;;
  esac
  mkdir -p "$(dirname "$out")"
  # Any processor of the kind will do, not only new ones. Blood strips the program itself, and Apple's linker signs it.
  (cd "$package" &&
    BLOOD_CPU=generic BLOOD_MUSL_SYSROOT=$sysroot blood build --opt z --lto full --target "$target" -o "$out")
  # Windows starts no scripts, so the tests there need programs that do.
  if [ "$package $platform" = 'test/stand-in win32-x64' ]; then
    for script in git curl ai-agent-skills claude codex agy; do cp "$out" "test/fixtures/bin/$script.exe"; done
  fi
done
ls -l "$package"/npm/*/*
