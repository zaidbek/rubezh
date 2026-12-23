S=/tmp/shots; mkdir -p $S; cd "$GITHUB_WORKSPACE"
shot() { adb exec-out screencap -p > $S/$1.png; }
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed; sleep 20
adb install public/rubezh.apk 2>&1 | tee $S/install.txt
adb logcat -c; adb shell am start -n com.rubezh.game/.MainActivity; sleep 5; shot 1
sleep 120; shot 2
adb shell input tap 620 1010; sleep 60; shot 3
adb shell input keyevent 4; sleep 15; shot 4
adb shell am force-stop com.rubezh.game; adb shell cmd connectivity airplane-mode enable; sleep 5; adb shell ping -c1 -W2 8.8.8.8 > $S/net.txt 2>&1
adb shell am start -n com.rubezh.game/.MainActivity; sleep 75; shot 5
adb logcat -d | grep -iE "CONSOLE|FATAL|AndroidRuntime" | tail -40 > $S/log.txt; true
