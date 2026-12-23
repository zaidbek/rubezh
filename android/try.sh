mkdir -p /tmp/shots; cd "$GITHUB_WORKSPACE"
adb install public/rubezh.apk 2>&1 | tee /tmp/shots/install.txt
adb shell settings put secure immersive_mode_confirmations confirmed
adb logcat -c; adb shell monkey -p com.rubezh.game -c android.intent.category.LAUNCHER 1; sleep 6; adb exec-out screencap -p > /tmp/shots/1.png
sleep 100; adb exec-out screencap -p > /tmp/shots/2.png
adb shell wm size | tee /tmp/shots/size.txt; adb shell dumpsys webviewupdate | head -8 >> /tmp/shots/size.txt
adb shell input tap 500 960; sleep 45; adb exec-out screencap -p > /tmp/shots/3.png
adb shell input keyevent 4; sleep 12; adb exec-out screencap -p > /tmp/shots/4.png
adb shell input keyevent 3; sleep 3; adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER | grep rubezh >> /tmp/shots/size.txt
adb logcat -d | grep -iE "chromium|rubezh|AndroidRuntime" | tail -60 > /tmp/shots/log.txt; true
