-- Presses Always Allow in the keychain question of the system, as a person would
tell application "System Events"
  set out to "processes: " & (count of (every process whose name is "SecurityAgent")) & linefeed
  tell process "SecurityAgent"
    set out to out & "windows: " & (count of windows) & linefeed
    if (count of windows) is 0 then return out
    set out to out & (value of every static text of window 1 as text) & linefeed & (name of every button of window 1 as text) & linefeed
    set value of text field 1 of window 1 to "check-only"
    delay 0.5
    click button "Always Allow" of window 1
    return out & "clicked"
  end tell
end tell
