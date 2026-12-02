# Noon Store: web

React storefront for the [Noon Store API](../api). See the [root README](../README.md) for the full setup.

```bash
cp .env.example .env     # REACT_APP_API_URL=http://localhost:3000
npm install
npm start
npm test -- --watchAll=false
npm run build
```

Pages: home, products, categories, brands, product details, cart, checkout (Cash or Stripe), orders, profile, forgot/reset/change password.
