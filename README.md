# Room Layout — Free 2D & 3D Room Planner + AI Room Redesign

**Live App:** [https://roomrefit.app](https://roomrefit.app)

Plan real room layouts starting with the furniture you already own. Combine **to-scale 2D & 3D floor planning** (real walkway clearances, door swings, L-shape wall cutouts) with **photorealistic AI room redesign** (Rearrange, Restyle, Empty Room Virtual Staging, Declutter, Brush Mask Edit, and Try a Product) — free to start in your browser with no account required.

## Core Tools

- **Interactive 2D & 3D Floor Planner**: [roomrefit.app](https://roomrefit.app) — Enter room dimensions in `cm` or `in`, toggle L-shaped wall cutouts, drag multiple doors & windows, lock heavy pieces, run 1-click Auto-Arrange, switch to 360° 3D Dollhouse Preview, save multiple rooms locally, share URL links, and export PNG blueprints.
- **Free 3D Room Planner (No Signup)**: [roomrefit.app/free-3d-room-planner/](https://roomrefit.app/free-3d-room-planner/)
- **L-Shaped Living Room & Sectional Planner**: [roomrefit.app/l-shaped-living-room/](https://roomrefit.app/l-shaped-living-room/)
- **Small Bedroom Planner (10×10 & 12×12)**: [roomrefit.app/bedroom-layout-planner/](https://roomrefit.app/bedroom-layout-planner/)
- **Studio Apartment Layout Planner**: [roomrefit.app/studio-apartment-layout/](https://roomrefit.app/studio-apartment-layout/)
- **Small Home Office Planner**: [roomrefit.app/home-office-layout/](https://roomrefit.app/home-office-layout/)
- **Free AI Virtual Staging (Empty Rooms)**: [roomrefit.app/empty-room-virtual-staging/](https://roomrefit.app/empty-room-virtual-staging/)
- **Free AI Room Declutter Tool**: [roomrefit.app/ai-room-declutter/](https://roomrefit.app/ai-room-declutter/)
- **Try Furniture in My Room From a Photo**: [roomrefit.app/try-furniture-in-my-room/](https://roomrefit.app/try-furniture-in-my-room/)

## Comparisons

- [Free Planner 5D Alternative](https://roomrefit.app/alternatives/planner-5d-free/)
- [IKEA Kreativ Alternative (Any Brand)](https://roomrefit.app/alternatives/ikea-kreativ-alternative/)
- [REimagineHome Alternative ($9 One-Time Room Pass)](https://roomrefit.app/alternatives/reimaginehome-alternative/)
- [Simple Homestyler Alternative](https://roomrefit.app/alternatives/homestyler-alternative/)

## Tech Stack

- Next.js (Static Export) + TypeScript
- Custom SVG 2D spatial collision & clearance engine + Canvas 3D Dollhouse renderer
- On-device furniture detection via Transformers.js / ONNX Runtime Web
- Cloudflare Workers + D1 + Gemini multimodal API + Stripe Checkout & Webhooks
