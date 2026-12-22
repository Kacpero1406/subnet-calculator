# Kalkulator podsieci IPv4

Liczy zakres sieci, maskę i liczbę hostów, pokazuje podział bitów i dzieli sieć na mniejsze podsieci.

**[Otwórz aplikację](https://kacpero1406.github.io/subnet-calculator/)**

![Wynik dla 192.168.10.77/26](docs/screenshot.png)

- maska jako `/26` albo `255.255.255.192`
- poprawna obsługa sieci `/31` i `/32`
- rozpoznawanie adresów prywatnych, CGNAT, multicast i innych zakresów specjalnych

## Uruchomienie

```bash
npm start
npm test
```

Bez frameworka i bez zewnętrznych bibliotek. Logika jest oddzielona od strony, dlatego testy działają w samym Node.js.
