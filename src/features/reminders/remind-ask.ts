import { toast } from "@/ui/toast";
import { enableReminders, readMode, shouldOffer } from "./push";

const ASKED = "remind-ask";

// After a student's first shift signup on a phone, one more toast beside "You're in" offers reminders, once per phone.
// Its Turn on tap is the user gesture the browser needs to show the permission prompt.
export function offerReminders() {
  let asked = true;
  try {
    asked = localStorage.getItem(ASKED) === "1";
    if (!shouldOffer(readMode(), Notification.permission, asked)) return;
    localStorage.setItem(ASKED, "1");
  } catch {
    // No storage or no Notification API (private mode, old browser): skip the offer; the Hours row still has the switch.
    return;
  }
  toast.info("Get a reminder before your shifts?", 12000, {
    label: "Turn on",
    run: async () => {
      const result = await enableReminders();
      if (result === "later") return;
      toast(result === "on" ? "Reminders on" : result === "denied" ? "Notifications are blocked" : "Couldn't turn on reminders");
    },
  });
}
