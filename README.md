# Abaidua Trading Enterprise – React version

The same shop as the original static pages (`../index.html`, `../policies.html`,
`../abaidua-manage-97x.html`), rebuilt with React + Vite. Same design, same
Supabase database, same Paystack edge functions.

## Run it

    npm install
    npm run dev        # http://localhost:5173
    npm run build      # static site in dist/ (upload dist/ to your host)
    npm run preview    # serve the built dist/ locally

The build keeps the original page names, so links still work:
`index.html` (shop), `policies.html`, `abaidua-manage-97x.html` (admin, noindex).

## Where things are

- `src/ShopApp.jsx` – shop page layout
- `src/ShopContext.jsx` – catalogue, settings, cart (saved in localStorage), sign-in,
  wishlist, Paystack return handling
- `src/components/` – header, drawer menu, product grid & window, cart, Save-to-buy,
  account window (orders, plan instalments), wishlist, footer
- `src/admin/` – admin dashboard: overview, orders (search and filters), printing, products, shop settings,
  Save-to-buy plans, policies editor
- `src/PoliciesApp.jsx` – policies page
- `src/lib/` – Supabase client, price/tier helpers, Save-to-buy maths, database calls
- `src/data/catalog.json` + `public/products/` – the starter catalogue that used to be
  embedded in the HTML. It shows until the database answers, and is copied into an
  empty database the first time an admin signs in.
- `src/styles.css`, `src/policies.css` – the original CSS, unchanged class names.

## Left out on purpose

The old "✏️ Edit products" pop-up (`#ap`) and the first Save-to-buy form (`#save`)
were already hidden in the original pages and replaced by the admin dashboard and the
newer Save-to-buy plan form, so they were not ported.

## 3D landing section

`src/components/Hero.jsx` shows the first six in-stock products that have a photo as a turning ring of pictures, without names, prices or links
(`src/landing/scene.js`, Three.js, loaded separately). Photos come from the live product list, so changing them in
the admin page changes the landing section. Laptops turn the ring by scrolling; phones and tablets swipe.
The admin sign-in page (`src/admin/SignInScene.jsx`) shows the same ring beside the form.
The plain landing section is used if 3D is unavailable, data saving is on, or fewer than three photos exist.

## Save-to-buy items

The admin page "Save-to-buy items" chooses what customers can pick on a plan. It needs
`database/save-to-buy-items.sql` run once in Supabase; until then every product can be picked.
