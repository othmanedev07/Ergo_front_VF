import { useEffect, useMemo, useState } from "react";
import { Card, Col, ListGroup, Row } from "react-bootstrap";
import { PageHeading } from "widgets";
import type { NotificationProps } from "types";
import { NotificationItems } from "data/Notification";

const NotificationsHistory = () => {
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

  const ordered = useMemo(
    () => [...items].reverse(),
    [items]
  );

  return (
    <Row className="p-6">
      <Col xs={12}>
        <PageHeading heading="Notifications" />
        <Card>
          <Card.Body>
            {ordered.length === 0 ? (
              <div className="text-muted">Aucune notification</div>
            ) : (
              <ListGroup variant="flush">
                {ordered.map((item) => (
                  <ListGroup.Item key={item.id}>
                    <div className="fw-semibold">{item.sender}</div>
                    <div className="text-muted">{item.message}</div>
                  </ListGroup.Item>
                ))}
              </ListGroup>
            )}
          </Card.Body>
        </Card>
      </Col>
    </Row>
  );
};

export default NotificationsHistory;
