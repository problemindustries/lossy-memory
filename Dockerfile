FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css mark.svg lossy-memory-social.png robots.txt sitemap.xml model.js sans.js datasets.js symbols.js engine.js renderer.js formats.js studio.js pageview.js LICENSE /site/
COPY fonts/InterVariable.woff2 fonts/Redaction-Regular.woff2 fonts/Inter-OFL.txt fonts/Redaction-OFL.txt /site/fonts/
COPY dist/ /site/
COPY developers/ /site/developers/
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
