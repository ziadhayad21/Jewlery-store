# Aurelia Jewelry

English-language jewelry e-commerce site (college project). Plain HTML, CSS and JavaScript on the front end, **Supabase** (PostgreSQL + Auth) as the backend. No build step.

## Run
Open `index.html` in a browser (needs internet for Supabase), or host the folder on any static host (GitHub Pages, Netlify, Vercel).

## Features
- Home, shop with category filter, search and sort, product page
- Shopping bag, checkout with **cash on delivery only**
- Orders are saved in the database with an order number; stock goes down automatically
- Order tracking by order number + phone number
- Customer register / log in with "my orders"
- Admin (footer link "Admin"): dashboard, orders with status changes (cancel puts stock back), add / edit / delete products
- Demo admin: `admin@aurelia.com` / `admin123` (change it after the presentation)

## How it is built
- `supabase/schema.sql`: tables (`products`, `orders`, `order_items`, `profiles`), row level security, and server functions
  - `place_order`: checks stock and recalculates prices on the server, so the browser cannot change prices
  - `track_order`: public tracking, needs the order number and the phone used
  - `admin_set_status`: admins only
- `supabase/seed.sql`: 12 sample products and the demo admin
- `config.js`: project URL and the public anon key (safe in the browser; row level security protects the data)

## Notes
- If customers must confirm their email at sign-up, turn it off for the demo in Supabase: Authentication > Providers > Email > "Confirm email".
