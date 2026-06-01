@echo off
if not exist sources.txt (
  for /R src %%f in (*.java) do @echo %%f>>sources.txt
)
javac --release 19 -d build\classes -cp lib\* @sources.txt
