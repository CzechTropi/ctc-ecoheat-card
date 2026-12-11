# CTC Tepelko Card

Přehledová karta pro Home Assistant pro tepelné čerpadlo **CTC EcoHeat 400** (země/voda) čtené přes ESPHome + Modbus. Česky, bez závislostí.

![Desktop](images/desktop.jpg)

## Co ukazuje

- **Tepelné čerpadlo** – stav, vyráběné teplo, venkovní teplota, patrona, režim. Vrtule se točí, když běží kompresor.
- **Příkon a COP** – jakmile existuje měření spotřeby. COP se barví podle toho, co je u CTC EcoHeat 400 při dané výstupní teplotě normální (katalog: 4,6 @ 35 °C, 3,65 @ 45 °C, 2,97 @ 55 °C).
- **Vrt** – teplota solanky do vrtu a z vrtu.
- **Nádrž** – teplota nahoře a dole.
- **Teplá voda** – teplota, cíl, režim, extra ohřev.
- **Radiátory** – teplota do radiátorů, zpátečka, požadovaná teplota, teplota doma, kolik hlavic chce teplo.
- **Dnes** – doba běhu, počet startů, denní COP (s měřením spotřeby).

![Animace](images/animace.gif)
- Trubkami, kterými právě teče voda, běží světelné pulzy ve směru toku; stojící trubky jsou šedé.
- Na telefonu (úzký sloupec) se karta přeskládá na výšku.
- Klepnutí na hodnotu otevře její detail s grafem. Tlačítko s ▾ otevře rozbalovací menu přímo na kartě (režim čerpadla, teplé vody, domu, extra ohřev).
- Karta se vždy vejde na výšku obrazovky.

<img src="images/mobil.jpg" width="320">

## Instalace

**Marketplace / HACS:** přidej tento repozitář jako vlastní repozitář (kategorie *Dashboard*) a nainstaluj *CTC Tepelko Card*.

**Ručně:** nahraj `ctc-tepelko-card.js` do `/config/www/` a přidej zdroj `/local/ctc-tepelko-card.js` (typ JavaScript module).

## Použití

Kartu přidej přes **Přidat kartu → CTC Tepelko Card**. Má vizuální editor, ve kterém vybereš entity:

- **Měření spotřeby a účinnost** – elektrický příkon (W), elektřina dnes (kWh) a volitelně COP. Když COP nevybereš, karta ho dopočítá z tepelného výkonu a příkonu. Bez měření spotřeby jsou příkon a COP jen ztlumené.
- **Hlavice a dům** – vyber termostaty (`climate`), ze kterých se počítá „hlavice chtějí teplo: X z N“. Hlavice chce teplo, když topí (`hvac_action: heating`) a v místnosti je méně, než má být. Vypnuté termostaty se nepočítají.
- Ostatní skupiny (čerpadlo, vrt a nádrž, teplá voda, radiátory) mají výchozí entity podle ESPHome zařízení *Tepelné čerpadlo*. Prázdné pole = výchozí entita.

Karta je nejlepší přes celou šířku (sekce s `column_span: 3`). V úzkém sloupci (telefon) se sama přeskládá na výšku.

### YAML

```yaml
type: custom:ctc-tepelko-card
power: sensor.kotelna_prikon            # W
elec_today: sensor.kotelna_energie_dnes # kWh
climates:
  - climate.obyvak
  - climate.loznice
  - climate.koupelna
```

| Klíč | Výchozí entita | Význam |
|---|---|---|
| `power` | `sensor.kotelna_prikon` | elektrický příkon (W) |
| `elec_today` | `sensor.kotelna_energie_dnes` | elektřina dnes (kWh) |
| `cop` | `sensor.tepelne_cerpadlo_cop` | okamžitý COP (nepovinné) |
| `climates` | – | seznam termostatů pro počítání hlavic |
| `heads` | `sensor.topeni_hlavice_potrebuji_teplo` | počet hlavic, které chtějí teplo (použije se jen bez `climates`) |
| `water_ok` | `binary_sensor.topeni_radiatory_maji_teplou_vodu` | voda do radiátorů je dost teplá |
| `room` / `house_mode` | `sensor.prumerna_teplota_doma` / `input_select.rezim_topeni` | teplota a režim domu |
| `status` | `sensor.tepelne_cerpadlo_prehled` | text stavu |
| `running` | `binary_sensor.tepelne_cerpadlo_kompresor_bezi` | kompresor běží |
| `hp_mode` | `select.tepelne_cerpadlo_rezim_topeni` | režim čerpadla |
| `thermal` / `outside` | `sensor.tepelne_cerpadlo_tepelny_vykon_tc` / `..._venkovni_teplota` | tepelný výkon (kW), venku |
| `aux` / `aux_power` | `binary_sensor.tepelne_cerpadlo_topi_patronou` / `sensor..._patrona_vykon` | patrona |
| `alarm` / `alarm_count` | `binary_sensor.tepelne_cerpadlo_alarm_aktivni` / `sensor..._pocet_alarmu` | alarm |
| `hp_out` / `hp_in` | `sensor.tepelne_cerpadlo_tc_vystup` / `..._tc_vstup` | čerpadlo → nádrž / zpět |
| `brine_in` / `brine_out` / `brine_pump` | `sensor..._solanka_vstup` / `..._solanka_vystup` / `binary_sensor..._cerpadlo_solanky_bezi` | vrt |
| `tank_top` / `tank_bottom` | `sensor..._nadrz_nahore` / `..._nadrz_dole` | nádrž |
| `dhw_mode` / `dhw_target` / `dhw_heating` / `circulation` / `extra` | `select..._rezim_teple_vody` / `sensor..._tv_stop_teplota` / `binary_sensor..._ohriva_teplou_vodu` / `binary_sensor..._cirkulace_tv` / `number..._extra_tv_casovac` | teplá voda |
| `rad_flow` / `rad_return` / `rad_target` / `rad_pump` | `sensor..._radiatory_vystup` / `..._radiatory_zpatecka` / `..._radiatory_zadana_teplota` / `binary_sensor..._obehove_cerpadlo_radiatoru` | radiátory |
| `runtime` / `starts` / `heat_today` | `sensor..._kompresor_dnes` / `..._starty_dnes` / `..._teplo_dnes` | dnešek |

Starší zápis `entities: { power: ... }` funguje také.

### Akce při klepnutí

Klepnutí na hodnotu standardně otevře její detail. Pro vybrané hodnoty to jde změnit (v editoru ve skupině *Akce při klepnutí*, nebo v YAML). Podporované akce jsou stejné jako jinde v HA: `more-info`, `navigate`, `url`, `perform-action`, `none`. V editoru je jen šest míst, kde jiná akce dává smysl: teplota doma (`room`), hlavice (`heads`), čerpadlo – nadpis a stav (`status`), venku (`outside`), spotřeba – příkon, COP a účinnost dnes (`power`) a dnešní běh (`runtime`). V YAML jde nastavit akci pro jakoukoli hodnotu podle klíče entity (`tank_top`, `brine_in`, `rad_flow`, …). Tlačítka s ▾ vždy otevírají rozbalovací menu.

```yaml
tap_actions:
  room:
    action: navigate
    navigation_path: /lovelace/home#mistnosti
  heads:
    action: navigate
    navigation_path: /lovelace/home#topeni
```


## Licence

MIT
