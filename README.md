# the-kit

A light and dark set of 88 React components. Install the pieces you use and edit the source in your app.

## Add a button

Start with a React 19 app with React DOM 19, TypeScript, Tailwind CSS 4 and shadcn configured. Use a src directory with @/* pointing to src/*. Use a CSS entry processed by Tailwind v4.

```sh
npx shadcn@latest add https://ui.gvaste.dev/r/v1/button.json
```

Use src/the-kit.css as your Tailwind entry, or import it once from the app entry and keep your own overrides after it. It includes the UI SDK layer before Tailwind and the three typefaces. Avoid importing Tailwind twice. Keep the relative stylesheet import in each component.

```tsx
import "./the-kit.css";
import { mountAnnouncers } from "@/lib/announce";
import { Button } from "@/components/ui/button";

mountAnnouncers();

export function Save({ saving }: { saving: boolean }) {
  return (
    <Button type="submit" status={saving ? "pending" : "idle"} pendingLabel="Saving">
      Save
    </Button>
  );
}
```

Use the same URL with a [different component name](COMPONENTS.md). The last 21 names there, from number-field on, are not at that URL yet: [copy them from a checkout](#change-the-source). Read the CLI diff before replacing files you have edited. Set the dark class on the document element for dark mode. Remove it for light mode. Override --accent, --signal and --radius-control on :root and .dark. Set --font-heading there to change the typeface of the titles. Keep the action text and focus ring readable in both modes.

## Change the accent

The default pair is graphite and platinum. Keep the theme class on the document element. To change the accent on every activation, use a native button around your logo. The helper changes CSS variables for the current document, including portaled controls. It stores nothing between visits.

```tsx
import { cycleAccent } from "@/lib/accent";

export function Brand() {
  return (
    <button type="button" aria-label="Change accent" onClick={() => cycleAccent()}>
      the-kit
    </button>
  );
}
```

Call resetAccent() to return to the neutral palette. Use --on-accent for text on --accent.

## Remove a component or roll back

Save a clean snapshot of your app before installing. To remove one component, remove its uses and check the remaining registry items for dependencies on it. Remove only files that belong exclusively to the removed item and match the installed version. Keep shared styles, helpers and license files. Run your app's checks. To undo a removal, add the same item again and restore your edits. To undo an install, restore your snapshot, including the manifest and lockfile, and reinstall from that lockfile.

## Change the source

The files in public/r/v1 come from src and COMPONENTS.md. After a change, write them again with `node scripts/registry.mjs`. Add `--check` to compare only.

To put pieces of this checkout in a project next to it, without the registry:

```sh
node scripts/add.mjs ../my-app button number-field
```

It copies what each piece imports, lists the files the project already changed instead of replacing them, and prints the packages to install.

## Use in a product

Read [the license](LICENSE.md) and [third-party notices](THIRD_PARTY_NOTICES.md). Commercial end products are allowed with credit. The theme installs the notices in src/licenses/the-kit/ for this layout. Keep them and credit the original repository. Selling the components or source themselves is prohibited.
