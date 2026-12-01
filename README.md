# Sean Hoar's Portfolio

This is my personal portfolio site showcasing my work and skills as a full-stack/front-end developer.

## Technologies Used

- React 18 for UI components
- TypeScript for type safety
- Vite for build tooling
- Tailwind CSS 3.3.5 for styling
- Font Awesome for icons
- GitHub Actions for CI/CD
- GitHub Pages for hosting

## Development

1. Clone the repository
2. Install dependencies: `npm install`
3. Start the development server: `npm run dev`
4. Open [http://localhost:5173](http://localhost:5173) in your browser

### Tailwind CSS Configuration

This project uses specific Tailwind CSS versions for compatibility:

```bash
npm install -D tailwindcss@3.3.5 postcss@8.4.31 autoprefixer@10.4.16
```

Since the project uses ESM (`"type": "module"` in package.json), the config files must use the `.cjs` extension:

In `postcss.config.cjs`:
```javascript
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

In `tailwind.config.cjs`:
```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#18BC9C',
        secondary: '#2C3E50',
      },
      fontFamily: {
        'montserrat': ['Montserrat', 'sans-serif'],
        'lato': ['Lato', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
```

### Font Handling

When using custom fonts with Tailwind CSS, there are multiple approaches:

1. Define fonts in the Tailwind config:
```javascript
fontFamily: {
  'montserrat': ['Montserrat', 'sans-serif'],
  'lato': ['Lato', 'sans-serif'],
},
```

2. Use standard CSS instead of Tailwind utility classes for fonts:
```css
body {
  font-family: 'Lato', sans-serif;
}
```

3. Use inline styles for components:
```jsx
<h1 style={{ fontFamily: "'Montserrat', sans-serif" }}>Heading</h1>
```

### Asset Handling for Deployment

For proper asset handling with Vite and GitHub Pages:

1. Configure the base path in `vite.config.ts`:
   ```typescript
   export default defineConfig({
     plugins: [react()],
     base: '/portfolio/', // Base path for GitHub Pages at username.github.io/portfolio/
   })
   ```

2. Create an assets module for importing images:
   ```typescript
   // src/assets/index.ts
   import profileImg from './images/IMG_3382.jpg';
   
   export const images = {
     profile: profileImg,
     // Other images...
   };
   ```

3. Use imported images in components:
   ```tsx
   import { images } from '../assets';
   
   // Then in your JSX:
   <img src={images.profile} alt="Profile" />
   ```

This approach ensures assets are properly handled in the build process and correctly referenced in the deployed application.

## Build

To build the production version:

```bash
npm run build
```

The built files will be in the `dist` directory.

## Deployment

The site is automatically deployed to GitHub Pages when changes are merged into the `main` branch.

## Content Security Policy

The production page is shipped with a CSP through `<meta http-equiv="Content-Security-Policy">` in `index.html` (and a matching redirect policy in `public/404.html`). This is also the GitHub Pages copy of the redirect page. The policy allows only the application and the known third-party hosts used for Google Analytics, Google Fonts, Font Awesome, the presentation iframe, and optional AdSense.

- Inline scripts are allowlisted with SHA-256 hashes rather than `unsafe-inline`. After changing either inline script, regenerate its hash and update the CSP.
- `VITE_ADS_ENABLED=true` with `VITE_ADSENSE_CLIENT` set enables AdSense; AdSense scripts and frames are allowlisted, and ad requests require the `script-src`, `img-src`, `connect-src`, and `frame-src` entries for Google ad hosts.
- Google Analytics is loaded from `googletagmanager.com`; this dynamic third-party script is an explicitly accepted risk because Google Analytics scripts cannot practically use SRI. Analytics network requests are limited to Google Analytics hosts.
- AdSense, when enabled, is an explicitly accepted risk because Google serves dynamic script content without a stable SRI hash. Its script and ad hosts are allowlisted only for the optional ads feature.
- Inter and Font Awesome are bundled locally through npm/Vite; no Google Fonts or cdnjs stylesheet is loaded at runtime.
- React's inline style attributes require `style-src 'unsafe-inline'`; scripts do not permit arbitrary inline JavaScript.

## CI/CD Workflow

This project uses GitHub Actions for continuous integration and deployment:

1. Pull Request workflow (`pull_request.yml`) verifies that the code builds correctly when PRs are created.
2. Deployment workflow (`deploy.yml`) automatically deploys the site to GitHub Pages when changes are merged to main.

### Dependency Security

Dependabot checks npm packages and GitHub Actions weekly. Pull requests must pass `npm audit --audit-level=high`, so high and critical advisories fail CI.

If an advisory appears to be a false positive or does not affect this project, document it in the pull request with the advisory ID and the reason it is not actionable. Link or open a tracking issue for the exception, and prefer updating or removing the affected dependency. Do not disable the audit or change its threshold without a repository-level review; any temporary exception must be limited, documented, and removed when the dependency or advisory changes.

## Branch Protection Rules

- New branches must be created from the latest 'main' branch
- Code cannot be directly pushed to 'main'
- All changes require a pull request
- Pull requests require passing status checks before merging

## License

All rights reserved. Copyright © Sean Hoar.