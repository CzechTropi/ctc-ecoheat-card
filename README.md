# CTC EcoHeat Card

Přehledová karta pro Home Assistant pro tepelné čerpadlo **CTC EcoHeat 400** (země/voda) čtené přes ESPHome + Modbus. Česky, bez závislostí, s vizuálním editorem.

![CTC EcoHeat Card na počítači](images/desktop.jpg)

## Co ukazuje

- **Tepelné čerpadlo** – co právě dělá, vyráběné teplo, venkovní teplota, patrona a režim čerpadla. Vrtule se točí, když běží kompresor. Při alarmu se box orámuje červeně a nad kartou se objeví upozornění s konkrétní poruchou (např. „Porucha: vysoký tlak“), od kdy trvá, a tlačítkem pro reset alarmu (reset se potvrzuje v okně). Vadné čidlo se ukáže oranžově.
- **Příkon a COP** – jakmile je k dispozici měření spotřeby. COP se barví podle toho, co je u CTC EcoHeat 400 při aktuální výstupní teplotě normální (katalog: 4,6 při 35 °C, 3,65 při 45 °C, 2,97 při 55 °C) a pod hodnotami je to napsané i slovy. Bez měření spotřeby jsou pole jen ztlumená.
- **Vrt** – teplota solanky do vrtu a z vrtu.
- **Nádrž** – teplota nahoře a dole.
- **Teplá voda** – aktuální a cílová teplota, režim a extra ohřev. Když ji čerpadlo právě ohřívá, objeví se „právě se ohřívá“, když běží cirkulace, „cirkulace běží“.
- **Radiátory** – teplota do radiátorů, zpátečka, požadovaná teplota, teplota doma, kolik hlavic chce teplo a stav topení v čerpadle (normálně / noční útlum / dovolená se zbývajícími dny / vypnuto). Když hlavice chtějí teplo, ale voda je studená, objeví se varování.
- **Kompresor běžel / počet startů** – jak dlouho dnes kompresor běžel a kolikrát startoval.

### Tok vody

Trubkami, kterými právě teče voda, běží světelné pulzy ve směru toku. Trubky, kterými nic neteče, jsou šedé.

![Animace toku vody](images/animace.gif)

### Ovládání přímo na kartě

- Tlačítka s **▾** (režim čerpadla, režim teplé vody, extra ohřev) se po klepnutí rozbalí přímo do seznamu voleb, výběr se hned nastaví. Když pod tlačítkem není místo, menu vyjede nahoru.
- Klepnutí na hodnotu otevře její detail s grafem, nebo akci podle nastavení (viz níže).

![Rozbalovací menu](images/menu.gif)

### Telefon

V úzkém sloupci se karta přeskládá na výšku a vejde se celá na obrazovku telefonu. Ve spodním řádku je dnešní běh, počet startů a průměrná délka jednoho běhu (zelená ≥ 15 min, oranžová 6–15 min, červená < 6 min). Karta také nikdy není vyšší než okno prohlížeče. Hodnota, která by se nevešla do svého sloupce (třeba 14,1 kW při rozběhu kompresoru), se sama zmenší.

<p>
<img src="images/mobil.jpg" width="300" alt="CTC EcoHeat Card na telefonu">
<img src="images/mobil.gif" width="300" alt="Animace na telefonu">
</p>

## Instalace

**Marketplace / HACS:** přidej `https://github.com/CzechTropi/ctc-ecoheat-card` jako vlastní repozitář (kategorie *Dashboard*) a nainstaluj **CTC EcoHeat Card**.

**Ručně:** nahraj `ctc-ecoheat-card.js` do `/config/www/` a přidej zdroj `/local/ctc-ecoheat-card.js` (typ JavaScript module).

## Použití

Kartu přidej přes **Přidat kartu → CTC EcoHeat Card**. Nejlépe vypadá přes celou šířku (sekce s `column_span: 3`). Nová karta si sama najde entity, které v HA existují, a nabídne všechny termostaty.

Vizuální editor má skupiny:

- **Akce při klepnutí (volitelné)** – viz níže.
- **Měření spotřeby a účinnost** – elektrický příkon (W), elektřina dnes (kWh), volitelně COP. Když COP nevybereš, karta ho dopočítá z tepelného výkonu a příkonu.
- **Hlavice a dům** – termostaty (`climate`), ze kterých se počítá „hlavice chtějí teplo: X z N“, teplota a režim domu. Hlavice chce teplo, když topí (`hvac_action: heating`) a v místnosti je méně, než má být. Vypnuté termostaty se nepočítají.
- **Tepelné čerpadlo**, **Vrt a nádrž**, **Teplá voda**, **Radiátory** – entity jednotlivých částí.

### YAML

```yaml
type: custom:ctc-ecoheat-card
power: sensor.kotelna_prikon            # W
elec_today: sensor.kotelna_energie_dnes # kWh
climates:
  - climate.obyvak
  - climate.loznice
  - climate.koupelna
tap_actions:
  room:
    action: navigate
    navigation_path: /lovelace/home#mistnosti
```

| Klíč | Výchozí entita | Význam |
|---|---|---|
| `power` | `sensor.kotelna_prikon` | elektrický příkon (W) |
| `elec_today` | `sensor.kotelna_energie_dnes` | elektřina dnes (kWh) |
| `cop` | `sensor.tepelne_cerpadlo_cop` | okamžitý COP (nepovinné) |
| `climates` | – | seznam termostatů pro počítání hlavic |
| `heads` | `sensor.topeni_hlavice_potrebuji_teplo` | počet hlavic, které chtějí teplo (jen když nejsou vybrané `climates`) |
| `water_ok` | `binary_sensor.topeni_radiatory_maji_teplou_vodu` | voda do radiátorů je dost teplá |
| `room` | `sensor.prumerna_teplota_doma` | teplota doma |
| `circuit` / `vac_days` | `sensor.tepelne_cerpadlo_topny_okruh` / `number.tepelne_cerpadlo_dovolena_pocet_dni` | stav topného okruhu a počet dní dovolené (klepnutím se otevře) |
| `status` | `sensor.tepelne_cerpadlo_prehled` | text stavu |
| `running` | `binary_sensor.tepelne_cerpadlo_kompresor_bezi` | kompresor běží |
| `hp_mode` | `select.tepelne_cerpadlo_rezim_topeni` | režim čerpadla |
| `thermal` / `outside` | `sensor.tepelne_cerpadlo_tepelny_vykon_tc` / `..._venkovni_teplota` | tepelný výkon (kW), venku |
| `aux` / `aux_power` | `binary_sensor.tepelne_cerpadlo_topi_patronou` / `sensor..._patrona_vykon` | patrona |
| `alarm` / `alarm_count` | `binary_sensor.tepelne_cerpadlo_alarm_aktivni` / `sensor..._pocet_alarmu` | alarm |
| `fault` | `sensor.tepelne_cerpadlo_porucha` | text aktivních poruch (`bez poruchy`, nebo poruchy oddělené čárkou) – v ESPHome složený z bitů registrů 551 a 656–659 |
| `alarm_reset` | `button.tepelne_cerpadlo_reset_alarmu` | tlačítko reset alarmu |
| `hp_out` / `hp_in` | `sensor.tepelne_cerpadlo_tc_vystup` / `..._tc_vstup` | čerpadlo → nádrž / zpět |
| `brine_in` / `brine_out` / `brine_pump` | `sensor..._solanka_vstup` / `..._solanka_vystup` / `binary_sensor..._cerpadlo_solanky_bezi` | vrt |
| `tank_top` / `tank_bottom` | `sensor..._nadrz_nahore` / `..._nadrz_dole` | nádrž |
| `dhw_mode` / `dhw_target` / `dhw_heating` / `circulation` / `extra` | `select..._rezim_teple_vody` / `sensor..._tv_stop_teplota` / `binary_sensor..._ohriva_teplou_vodu` / `binary_sensor..._cirkulace_tv` / `number..._extra_tv_casovac` | teplá voda |
| `rad_flow` / `rad_return` / `rad_target` / `rad_pump` | `sensor..._radiatory_vystup` / `..._radiatory_zpatecka` / `..._radiatory_zadana_teplota` / `binary_sensor..._obehove_cerpadlo_radiatoru` | radiátory |
| `runtime` / `starts` / `heat_today` | `sensor..._kompresor_dnes` / `..._starty_dnes` / `..._teplo_dnes` | dnešek |

Výchozí entity odpovídají ESPHome zařízení s názvem *Tepelné čerpadlo*. Starší zápis `entities: { power: ... }` funguje také.

### Akce při klepnutí

Klepnutí na hodnotu standardně otevře její detail. V editoru jde změnit akci na šesti místech, kde to dává smysl:

| Klíč | Místo na kartě |
|---|---|
| `room` | teplota doma |
| `heads` | hlavice chtějí teplo |
| `status` | nadpis a stav čerpadla |
| `outside` | venkovní teplota |
| `power` | příkon, COP a účinnost dnes |
| `runtime` | dnešní běh a starty |

V YAML jde nastavit akci pro jakoukoli hodnotu podle klíče z tabulky výše (`tank_top`, `brine_in`, `rad_flow`, …). Podporované akce jsou stejné jako jinde v HA: `more-info`, `navigate`, `url`, `perform-action`, `none`. Tlačítka s ▾ vždy otevírají rozbalovací menu.

### Další volby

| Klíč | Hodnoty | Význam |
|---|---|---|
| `menu_style` | `e` (výchozí), `a`, `b`, `c`, `d` | vzhled rozbalovacího menu: `e` vyjede z tlačítka, `a` seznam pod tlačítkem, `b` přepínač, `c` okno uprostřed karty, `d` seznam s nadpisem |

## Pro jaká čerpadla

Karta je kreslená pro **CTC EcoHeat 400**: vrt, nádrž s vestavěnou spirálou na teplou vodu a jeden okruh radiátorů. Hodnocení COP vychází z katalogových hodnot tohoto modelu. Jiné čerpadlo země/voda se stejným uspořádáním ji může použít s vlastními entitami, jen hodnocení COP bude orientační.

## Přejmenování

Karta se dřív jmenovala *CTC Tepelko Card* (`custom:ctc-tepelko-card`). Starý typ karty dál funguje, nové konfigurace ale používej s `custom:ctc-ecoheat-card`.

## Licence

MIT
