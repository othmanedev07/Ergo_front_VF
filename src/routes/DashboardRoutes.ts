import { DashboardMenuProps } from "types";
import { v4 as uuid } from "uuid";

/**
 * All Dashboard Routes
 *
 * Understanding name/value pairs for Dashboard routes
 *
 * Applicable for main/root/level 1 routes
 * icon        : string - It's only for main menu or you can consider 1st level menu item to specify icon name.
 *
 * Applicable for main/root/level 1 and subitems routes
 * id          : string - You can use uuid() as value to generate unique ID using uuid library, you can also assign constant unique ID for react dynamic objects.
 * title       : string - If menu contains children use title to provide main menu name.
 * badge       : string - (Optional - Default - '') If you specify badge value it will be displayed beside the menu title or menu item.
 * badgecolor  : string - (Optional - Default - 'primary') - Used to specify badge background color.
 *
 * Applicable for subitems / children items routes
 * name        : string - If it's a menu item in which you are specifying a link, use name (don't use title for that).
 * children     : Array - Use to specify submenu items.
 *
 * Used to segregate menu groups
 * grouptitle  : boolean - (Optional - Default - false) If you want to group menu items you can use grouptitle = true,
 * (Use title: value to specify group title e.g. COMPONENTS, DOCUMENTATION that we did here.)
 */

export const DashboardMenu: DashboardMenuProps[] = [
  {
    id: uuid(),
    title: "Dashboard",
    icon: "home",
    link: "/",
  },
  {
    id: uuid(),
    title: "Couvertures",
    icon: "pie-chart",
    link: "/pages/couvertures",
  },
  {
    id: uuid(),
    title: "Produits",
    icon: "layers",
    link: "/pages/produits",
  },
  {
    id: uuid(),
    title: "Fournisseurs",
    icon: "users",
    link: "/pages/fournisseurs",
  },
  {
    id: uuid(),
    title: "Utilisateurs",
    icon: "user",
    link: "/pages/utilisateurs",
  },
  {
    id: uuid(),
    title: "Commandes",
    icon: "shopping-cart",
    link: "/pages/commandes",
  },
  {
    id: uuid(),
    title: "Ventes mensuelles",
    icon: "bar-chart",
    link: "/pages/ventes-mensuelles",
  },
  {
    id: uuid(),
    title: "Stocks",
    icon: "archive",
    link: "/pages/stocks",
  },
];
