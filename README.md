# Kalkulator podsieci

Liczy sieci IPv4 i IPv6, układa plan podsieci i porządkuje listy adresów.

**[Otwórz aplikację](https://kacpero1406.github.io/subnet-calculator/)**

![Plan podsieci dla pięciu działów](docs/screenshot.png)

## Funkcje

- **Sieć:** zakres, maska, liczba hostów, rodzaj adresu i podział na mniejsze podsieci
- **Plan podsieci:** z listy „nazwa i liczba hostów” powstaje plan VLSM, który można pobrać jako CSV
- **Lista sieci:** pokrywające się wpisy, najkrótsza równoważna lista i sprawdzenie, do której sieci należy adres

## Uruchomienie

```bash
npm start      # serwer lokalny, potrzebny Node.js
```

## Jak to działa

- Adresy są liczbami `BigInt`, więc ten sam kod obsługuje 32 i 128 bitów.
- Plan zaczyna od największych podsieci, dzięki czemu nie powstają luki.
- Zapis IPv6 jest skracany zgodnie z RFC 5952.
- Sieci `/31` i `/32` są liczone poprawnie, bez adresu rozgłoszeniowego.

## Ograniczenia

Plan VLSM działa tylko dla IPv4. W IPv6 sieć lokalna dostaje zwykle całe `/64`.

## Testy

```bash
npm test
```

## Technologie

JavaScript bez frameworka i zewnętrznych bibliotek, moduły ES, testy `node:test`, GitHub Actions, GitHub Pages.

---

[Więcej moich projektów](https://github.com/Kacpero1406)
