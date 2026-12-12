import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { toast } from "sonner";
import { supabase } from "./supabase";

export async function initNativePushNotifications(userId) {
  if (!userId || !Capacitor.isNativePlatform()) return;

  try {
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === "prompt") {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== "granted") return;

    await PushNotifications.removeAllListeners();

    PushNotifications.addListener("registration", async (token) => {
      if (token?.value) {
        await supabase
          .from("profiles")
          .update({ fcm_token: token.value })
          .eq("id", userId);
      }
    });

    PushNotifications.addListener("pushNotificationReceived", (notif) => {
      toast.info(`${notif.title || "PENA PDS"}: ${notif.body || ""}`);
    });

    await PushNotifications.register();
  } catch (err) {
    console.warn("Push notification init skipped:", err);
  }
}
