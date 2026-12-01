# Widgets

Reusable React components that make no assumptions about the app. The module is written like an external library, so changes here don't ripple through the codebase.

## Contents

- **Common:** Checkbox, Button, ButtonGroup, IconButton, IconSet, Listbox, Option, RadioGroup, Radio, SVG, Tag, Tree, Toggle.
- **Toolbars** group widgets that control one area of the app; one can also be the app's top command bar. Toolbar, ToolbarButton, MenuButton, ToolbarToggleButton.
- **Menus** are usually floating panels with commands that run at once. ContextMenu, Menu, MenuCheckboxItem, MenuDivider, MenuItem, MenuRadioGroup, MenuRadioItem, MenuSubItem.
- **Popovers** use Windows UI names:
  - a *flyout* is a light container that pops up and is easy to dismiss, e.g. toolbar menus;
  - a *dialog* asks the user something and traps focus. Use it only for important tasks, such as irreversible ones.

  Alert, Dialog, DialogButton, DialogActions, Flyout, Tooltip.

## Styling

Each component folder has one SCSS file named after the folder.
