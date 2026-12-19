# Variante auto-hébergée (facultative). À lancer depuis la racine du dépôt :
#   docker build -f docker/Dockerfile -t la-famille-insoumise .
#   docker run -d -p 8089:80 la-famille-insoumise
# Le HTTPS (indispensable pour le mode hors-ligne) se fait devant, par un reverse proxy.
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY site/ /usr/share/nginx/html/
