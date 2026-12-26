import { useGT } from "gt-react";
import { useState } from "react";

import { Switch } from "../ui/switch";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

// TRAIL-PATCH: desktop login item so Trail Pins works after a reboot.
export function OpenAtLoginSetting() {
  const searchableSetting = useSearchableSetting();
  const gt = useGT();
  const setEnabled = window.desktopBridge?.setOpenAtLogin;
  const [enabled, setEnabledState] = useState(
    () => window.desktopBridge?.getOpenAtLogin?.() === true,
  );
  const [isUpdating, setIsUpdating] = useState(false);
  if (!setEnabled) return null;

  return (
    <SettingsRow
      {...searchableSetting("open-at-login")}
      description={
        enabled
          ? gt`Trail opens when you sign in, so pins can run without starting the app yourself.`
          : gt`Open Trail automatically when you sign in to this computer.`
      }
      control={
        <Switch
          checked={enabled}
          disabled={isUpdating}
          onCheckedChange={() => {
            const next = !enabled;
            setIsUpdating(true);
            void setEnabled(next)
              .then(() => setEnabledState(next))
              .finally(() => setIsUpdating(false));
          }}
          aria-label={gt`Open Trail at login`}
        />
      }
    />
  );
}
