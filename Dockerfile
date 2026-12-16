FROM python:3.12-slim
WORKDIR /app
COPY app.py index.html logo.webp ./
ENV PORT=8080 DB_PATH=/data/game.db
RUN mkdir -p /data
EXPOSE 8080
CMD ["python", "app.py"]
