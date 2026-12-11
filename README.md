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
- Trubky, kterými právě teče voda, mají barvu podle teploty a běžící proužky; stojící jsou šedé.
- Na telefonu (úzký sloupec) se karta přeskládá na výšku.
- Klepnutí na hodnotu otevře její detail, klepnutí na tlačítko s ▾ přepne režim.

<img src="images/mobil.jpg" width="320">

## Instalace

**Marketplace / HACS:** přidej tento repozitář jako vlastní repozitář (kategorie *Dashboard*) a nainstaluj *CTC Tepelko Card*.

**Ručně:** nahraj `ctc-tepelko-card.js` do `/config/www/` a přidej zdroj `/local/ctc-tepelko-card.js` (typ JavaScript module).

## Použití

```yaml
type: custom:ctc-tepelko-card
```

Karta je nejlepší přes celou šířku (sekce s `column_span: 3`).

### Vlastní entity

Výchozí entity odpovídají ESPHome zařízení s názvem *Tepelné čerpadlo*. Jakoukoli lze přepsat:

```yaml
type: custom:ctc-tepelko-card
entities:
  power: sensor.muj_mereni_prikonu        # W
  elec_today: sensor.moje_energie_dnes    # kWh
  room: sensor.prumerna_teplota_doma
```

| Klíč | Výchozí entita | Význam |
|---|---|---|
| `status` | `sensor.tepelne_cerpadlo_prehled` | text stavu |
| `running` | `binary_sensor.tepelne_cerpadlo_kompresor_bezi` | kompresor běží |
| `hp_mode` | `select.tepelne_cerpadlo_rezim_topeni` | režim čerpadla |
| `thermal` | `sensor.tepelne_cerpadlo_tepelny_vykon_tc` | tepelný výkon (kW) |
| `outside` | `sensor.tepelne_cerpadlo_venkovni_teplota` | venkovní teplota |
| `power` | `sensor.kotelna_prikon` | elektrický příkon (W) |
| `cop` | `sensor.tepelne_cerpadlo_cop` | okamžitý COP |
| `aux` / `aux_power` | `binary_sensor.tepelne_cerpadlo_topi_patronou` / `sensor.tepelne_cerpadlo_patrona_vykon` | patrona |
| `alarm` / `alarm_count` | `binary_sensor.tepelne_cerpadlo_alarm_aktivni` / `sensor.tepelne_cerpadlo_pocet_alarmu` | alarm |
| `hp_out` / `hp_in` | `sensor.tepelne_cerpadlo_tc_vystup` / `..._tc_vstup` | čerpadlo → nádrž / zpět |
| `brine_in` / `brine_out` / `brine_pump` | `sensor.tepelne_cerpadlo_solanka_vstup` / `..._solanka_vystup` / `binary_sensor..._cerpadlo_solanky_bezi` | vrt |
| `tank_top` / `tank_bottom` | `sensor.tepelne_cerpadlo_nadrz_nahore` / `..._nadrz_dole` | nádrž |
| `dhw_mode` / `dhw_target` / `dhw_heating` / `circulation` / `extra` | `select..._rezim_teple_vody` / `sensor..._tv_stop_teplota` / `binary_sensor..._ohriva_teplou_vodu` / `binary_sensor..._cirkulace_tv` / `number..._extra_tv_casovac` | teplá voda |
| `rad_flow` / `rad_return` / `rad_target` / `rad_pump` | `sensor..._radiatory_vystup` / `..._radiatory_zpatecka` / `..._radiatory_zadana_teplota` / `binary_sensor..._obehove_cerpadlo_radiatoru` | radiátory |
| `house_mode` / `room` | `input_select.rezim_topeni` / `sensor.prumerna_teplota_doma` | dům |
| `heads` / `water_ok` | `sensor.topeni_hlavice_potrebuji_teplo` / `binary_sensor.topeni_radiatory_maji_teplou_vodu` | hlavice |
| `runtime` / `starts` / `heat_today` / `elec_today` | `sensor..._kompresor_dnes` / `..._starty_dnes` / `..._teplo_dnes` / `sensor.kotelna_energie_dnes` | dnešek |

Počet hlavic celkem se počítá z entit `climate.topeni_*` (bez garáže), které nejsou vypnuté.

## Licence

MIT
