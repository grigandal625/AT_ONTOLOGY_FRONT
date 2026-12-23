-include .env

IMAGE ?= grigandal625/at-ontology-front:latest
CONTAINER ?= at-ontology-front
PORT ?= 5000

build:
	docker build -t "${IMAGE}" .

start:
	docker run --name "${CONTAINER}" -d -p "${PORT}:${PORT}" --env-file .env "${IMAGE}"

stop:
	-docker kill "${CONTAINER}"
	-docker rm "${CONTAINER}"

push:
	docker push "${IMAGE}"
