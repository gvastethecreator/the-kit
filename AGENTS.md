# Using the-kit

Read README.md and COMPONENTS.md first. Check the installed component types and its stylesheet before changing a call site. Install only the entries the app uses. Review the registry diff before overwriting customized source. Keep @ui-sdk/core and @ui-sdk/react on the same version.

Use native labels, submit buttons and links. Give icon controls a name. Keep visible focus, keyboard selection and focus return. Compose refs when adding a wrapper around a field. Confirm that pressing its label focuses or activates the control. Use one Toaster and call mountAnnouncers from @/lib/announce once per document when using announcements. Avoid duplicate status messages.

Check a long value and an error at phone width, both palettes, keyboard-only use, forced colors and reduced motion. Prefer semantic variables to new color literals. Preserve state, children, render props, event arguments and refs. Respect LICENSE.md and THIRD_PARTY_NOTICES.md.
