FROM loadimpact/k6:latest
WORKDIR /test
COPY . /test
CMD ["run", "booking_test.js"]
