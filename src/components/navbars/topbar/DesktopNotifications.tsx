import { ListGroup, Dropdown, Image } from "react-bootstrap";
import { Link, useNavigate } from "react-router-dom";
import { NotificationProps } from "types";
import { NotificationList } from "./NotificationList";
import { useAuthUser } from "hooks/useAuthUser";
import { logout } from "services/auth";

interface DesktopNotificationProps {
  data: NotificationProps[];
}

export const DesktopNotifications: React.FC<DesktopNotificationProps> = ({
  data,
}) => {
  const navigate = useNavigate();
  const user = useAuthUser();

  const displayName =
    (user &&
      typeof user === "object" &&
      "nom_complet" in user &&
      typeof (user as { nom_complet?: unknown }).nom_complet === "string" &&
      (user as { nom_complet: string }).nom_complet) ||
    (user &&
      typeof user === "object" &&
      "name" in user &&
      typeof (user as { name?: unknown }).name === "string" &&
      (user as { name: string }).name) ||
    (user &&
      typeof user === "object" &&
      "email" in user &&
      typeof (user as { email?: unknown }).email === "string" &&
      (user as { email: string }).email) ||
    "User";

  const email =
    user &&
    typeof user === "object" &&
    "email" in user &&
    typeof (user as { email?: unknown }).email === "string"
      ? (user as { email: string }).email
      : null;

  return (
    <ListGroup
      as="ul"
      bsPrefix="navbar-nav"
      className="navbar-right-wrap ms-auto d-flex nav-top-wrap"
    >
      <Dropdown as="li" className="stopevent">
        <Dropdown.Toggle
          as="a"
          bsPrefix=" "
          id="dropdownNotification"
          className="btn btn-light btn-icon rounded-circle indicator indicator-primary text-muted"
        >
          <i className="fe fe-bell"></i>
        </Dropdown.Toggle>
        <Dropdown.Menu
          className="dashboard-dropdown notifications-dropdown dropdown-menu-lg dropdown-menu-end py-0"
          aria-labelledby="dropdownNotification"
          align="end"
        >
          <Dropdown.Item className="mt-3" bsPrefix=" " as="div">
            <div className="border-bottom px-3 pt-0 pb-3 d-flex justify-content-between align-items-end">
              <span className="h4 mb-0">Notifications</span>
              <Link to="/" className="text-muted">
                <span className="align-middle">
                  <i className="fe fe-settings me-1"></i>
                </span>
              </Link>
            </div>

            <NotificationList notificationItems={data} />
            <div className="border-top px-3 pt-3 pb-3">
              <Link
                to="/pages/notifications"
                className="text-link fw-semi-bold"
              >
                See all Notifications
              </Link>
            </div>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>
      <Dropdown as="li" className="ms-2">
        <Dropdown.Toggle
          as="a"
          bsPrefix=" "
          className="d-flex align-items-center text-decoration-none"
          id="dropdownUser"
        >
          <div className="avatar avatar-md avatar-indicators avatar-online me-2">
            <Image
              alt="avatar"
              src="/images/avatar/avatar-1.jpg"
              className="rounded-circle"
            />
          </div>
          <span className="fw-semibold text-dark d-none d-lg-inline">
            {displayName}
          </span>
        </Dropdown.Toggle>
        <Dropdown.Menu
          className="dropdown-menu dropdown-menu-end "
          align="end"
          aria-labelledby="dropdownUser"
        >
          <Dropdown.Item as="div" className="px-4 pb-0 pt-2" bsPrefix=" ">
            <div className="lh-1 ">
              <h5 className="mb-1">{displayName}</h5>
              {email && <div className="text-muted fs-6">{email}</div>}
            </div>
            <div className=" dropdown-divider mt-3 mb-2"></div>
          </Dropdown.Item>
          <Dropdown.Item
            onClick={() => {
              logout();
              navigate("/auth/sign-in", { replace: true });
            }}
          >
            <i className="fe fe-power me-2"></i>Sign Out
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>
    </ListGroup>
  );
};
