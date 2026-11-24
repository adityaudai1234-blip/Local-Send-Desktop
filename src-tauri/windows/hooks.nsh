; BeamDrop Windows NSIS Installer & Uninstaller Hooks
; Guarantees received files and user documents are never deleted on uninstall,
; and explicitly prompts before removing optional application settings/database.

!macro NSIS_HOOK_POSTINSTALL
  ; Shortcuts and Start Menu entries are managed cleanly by Tauri's NSIS template.
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Never touch user Downloads or personal documents during uninstall.
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  MessageBox MB_YESNO|MB_ICONQUESTION \
    "BeamDrop binaries and shortcuts have been removed.$\r$\n$\r$\nYour received files in Downloads remain untouched.$\r$\n$\r$\nDo you also want to remove BeamDrop preferences and transfer history ($LOCALAPPDATA\BeamDrop)?" \
    /SD IDNO IDNO skip_appdata_cleanup
  RMDir /r "$LOCALAPPDATA\BeamDrop"
  skip_appdata_cleanup:
!macroend
