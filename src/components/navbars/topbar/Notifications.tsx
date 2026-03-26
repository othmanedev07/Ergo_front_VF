// import node module libraries
import { Fragment, useEffect, useState } from "react";
import { useMediaQuery } from "react-responsive";

// import data files
// import NotificationList from "data/Notification";
import { NotificationItems } from "data/Notification";
import type { NotificationProps } from "types";

// import hooks
import { useMounted } from "hooks/useMounted";
import { DesktopNotifications } from "./DesktopNotifications";
import { MobileNotifications } from "./MobileNotifications";

const Notifications = () => {
  const hasMounted = useMounted();
  const [items, setItems] = useState<NotificationProps[]>(NotificationItems);

  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem("app:notifications");
        const parsed = raw ? (JSON.parse(raw) as NotificationProps[]) : [];
        setItems([...NotificationItems, ...parsed]);
      } catch {
        setItems(NotificationItems);
      }
    };
    load();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "app:notifications") load();
    };
    const onCustom = () => load();
    window.addEventListener("storage", onStorage);
    window.addEventListener("notifications:updated", onCustom as EventListener);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("notifications:updated", onCustom as EventListener);
    };
  }, []);

  const isDesktop = useMediaQuery({
    query: "(min-width: 1224px)",
  });

  return (
    <Fragment>
      {hasMounted && isDesktop ? (
        <DesktopNotifications data={items} />
      ) : (
        <MobileNotifications data={items} />
      )}
    </Fragment>
  );
};

export default Notifications;
