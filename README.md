# CTC EcoHeat Card

Přehledová karta pro Home Assistant pro tepelné čerpadlo **CTC EcoHeat 400** (země/voda) čtené přes ESPHome + Modbus. Česky, bez závislostí, s vizuálním editorem. Na počítači se rozloží na šířku, na telefonu na výšku – vždy celá na jedné obrazovce.

![CTC EcoHeat Card na počítači a na telefonu](images/prehled-v1.10.0.gif)

Trubkami, kterými právě teče voda, běží světelné pulzy ve směru toku, vrtule se točí, když běží kompresor. Trubky, kterými nic neteče, jsou šedé.

## Co ukazuje

- **Tepelné čerpadlo** – u nadpisu v barevném oválku, co právě dělá (viz [Stavy](#stavy)), teplo z kompresoru (**Teplo TČ**), venkovní teplota, patrona (vypnutá, nebo kolik kW právě topí, např. „Patrona 3,8 kW“) a režim čerpadla. Při poruše viz [Poruchy a upozornění](#poruchy-a-upozornění).
- **Příkon TČ a COP** – jakmile je k dispozici měření spotřeby. **Příkon TČ** je příkon samotného čerpadla: když topí patrona, karta její výkon od měřeného příkonu odečte, protože patrona má vlastní pruh hned pod tím. Platí tak, že Teplo TČ ÷ Příkon TČ = COP, a celkovou spotřebu dostaneš jako Příkon TČ + Patrona. **COP** je COP kompresoru, barví se podle toho, co je u CTC EcoHeat 400 při aktuální výstupní teplotě normální (katalog: 4,6 při 35 °C, 3,65 při 45 °C, 2,97 při 55 °C), a pod ním je krátký komentář, např. „výborné · běžně 2,7“ (na počítači na dvou řádcích). Když čerpadlo stojí, komentář zmizí. Bez měření spotřeby jsou pole jen ztlumená.
- **Vrt** – teplota solanky do vrtu a z vrtu.
- **Nádrž** – teplota nahoře a dole. Dvě topné spirály u stěn nádrže ukazují elektrickou patronu: když netopí, jsou tmavé, když topí, svítí žlutě (viz [Patrona](#patrona)).
- **Teplá voda** – u nadpisu stav, co se s vodou právě děje (viz [Stavy](#stavy)), uprostřed aktuální a cílová teplota (teď / cíl) a dole dvě dlaždice: **Režim** (úsporný / normální / komfort / vlastní) a **Extra ohřev** (vypnuto, nebo kolik hodin zbývá – viz [Extra ohřev](#extra-ohřev)).
- **Radiátory** – u nadpisu stav (viz [Stavy](#stavy)), teplota do radiátorů, zpátečka, teplota doma a kolik hlavic chce teplo (X z N). Dole dlaždice **Režim topení** se stavem topného okruhu v čerpadle: Normální, Noční útlum (modře), Dovolená se zbývajícími dny (tyrkysově), Vypnuto. Na rozdíl od teplé vody se tu nic nepřepíná, proto dlaždice nemá ▾.

Obě sekce mají stejnou stavbu na počítači i na telefonu: nahoře název a stav, uprostřed hodnoty, dole dlaždice s nastavením.
- **Kompresor běžel / počet startů / COP dnes** – jak dlouho dnes kompresor běžel, kolikrát startoval a jaké měl dnes průměrné COP (barevně: výborné, dobré, průměrné, slabé). COP dnes bere ze senzoru `cop_today`, který má odečtenou elektřinu patrony; bez něj ho karta dopočítá jako teplo dnes ÷ elektřina dnes, a pak v něm patrona je. Na telefonu mají popisky kratší tvar: Kompresor · Starty · COP dnes.

## Stavy

U každého bloku je u nadpisu krátký stav v barevném oválku, vždy nad pravým sloupcem hodnot. Barva říká, co se děje: **oranžová** topí nebo ohřívá, **sytě oranžová** elektrická patrona, **tyrkysová** dovolená, **modrá** noční útlum, **žlutá** čeká na teplou vodu, **červená** porucha, **šedá** vypnuto. Když se s blokem nic neděje, žádný stav se neukazuje – barevný oválek se tak objeví jen tehdy, když je co sledovat.

| Blok | Stav | Kdy |
|---|---|---|
| Tepelné čerpadlo | **vytápění** | kompresor topí do radiátorů |
| | **ohřev vody** | kompresor ohřívá teplou vodu (horní část nádrže) |
| | **přitápění** | běží kompresor a pomáhá mu elektrická patrona |
| | **patrona** | topí jen elektrická patrona |
| | **start** | kompresor se rozbíhá |
| | **temperování** | dovolená, ale čerpadlo drží dům na snížené teplotě |
| | **dovolená** | dovolená a čerpadlo nic nedělá |
| | **vypnuto** / **porucha** / **bez spojení** | režim čerpadla vypnutý / alarm / ESP neodpovídá |
| Teplá voda | **ohřev** | čerpadlo ohřívá vodu |
| | **dovolená** | dovolená – čerpadlo vodu neohřívá |
| | **extra ohřev** | běží extra ohřev teplé vody |
| | **cirkulace** | běží cirkulace teplé vody |
| Radiátory | **vytápění** | hlavice chtějí teplo a do radiátorů jde teplá voda |
| | **náběh** | hlavice chtějí teplo, ale voda je zatím studená (obvykle čerpadlo dohřívá teplou vodu); blok dostane žlutý rámeček |
| | **dovolená** | dovolená (tyrkysově) |
| | **útlum** | noční útlum (modře) |
| | **vypnuto** | topení je v čerpadle vypnuté |

Delší stav se posune tak, aby nenarazil do nadpisu ani do okraje bloku.

<p>
<img src="images/stavy-v1.10.0.png" width="600" alt="Stavy na počítači – čerpadlo ohřívá vodu, radiátory mají náběh">
<img src="images/stavy-mobil-v1.10.0.png" width="300" alt="Stavy na telefonu – dovolená s temperováním">
</p>

### Patrona

Elektrická patrona vyrábí nejdražší teplo, proto je vidět na třech místech: ve stavu čerpadla (**přitápění**, když pomáhá kompresoru, nebo **patrona**, když topí sama), v červeném pruhu **Patrona 3,8 kW** (výkon po krocích 0,3 kW, jak ho hlásí čerpadlo) a jako dvě žlutě svítící spirály v nádrži. Když netopí, pruh je šedý s textem „Patrona vypnutá“ – zůstává na stejném místě, aby se karta nepřeskupovala. Klepnutím na spirálu nebo na pruh se otevře graf výkonu patrony.

Výkon patrony se nepočítá do **Příkonu TČ** ani do **COP** – ty patří jen kompresoru. Celkem čerpadlo bere Příkon TČ + Patrona.

<p>
<img src="images/patrona-v1.11.0.png" width="600" alt="Patrona topí – červený pruh, spirály v nádrži svítí, Příkon TČ bez patrony">
<img src="images/patrona-mobil-v1.11.0.png" width="300" alt="Patrona na telefonu">
</p>

### Extra ohřev

Dlaždice **Extra ohřev** ukazuje šedě „vypnuto“, nebo oranžově, kolik hodin ještě zbývá. Po klepnutí se rozbalí stejně jako výběr režimu, ale místo seznamu je uvnitř **− hodnota +**: každé klepnutí přidá nebo ubere půl hodiny (stejně jako na displeji čerpadla) a hned se pošle do čerpadla, menu zůstane otevřené. Když odpočet zrovna není na celé půlhodině (např. 1,3 h), tlačítka skočí na nejbližší celou půlhodinu. **Vypnout** ukončí extra ohřev jedním klepnutím. Tlačítka jsou dost velká na ovládání prstem.

<p>
<img src="images/extra-v1.11.0.png" width="370" alt="Rozbalený extra ohřev na počítači">
<img src="images/extra-mobil-v1.11.0.png" width="390" alt="Rozbalený extra ohřev na telefonu">
</p>

### Ovládání přímo na kartě

- Tlačítka a dlaždice s **▾** (režim čerpadla, režim teplé vody) se po klepnutí rozbalí přímo do seznamu voleb, výběr se hned nastaví. Když pod tlačítkem není místo, menu vyjede nahoru. Extra ohřev se rozbalí stejně, jen s tlačítky − / + (viz [Extra ohřev](#extra-ohřev)). Dlaždice režim topení jen ukazuje stav.
- Klepnutí na hodnotu otevře její detail s grafem, nebo akci podle nastavení (viz níže).

![Rozbalovací menu](images/menu-v1.10.0.jpg)

### Na telefonu

Když je sloupec užší než 560 px, karta se sama přeskládá na výšku. Teplá voda a Radiátory jsou vedle sebe, dlaždice s nastavením jsou dost velké na ovládání prstem. Karta nikdy není vyšší než okno prohlížeče a hodnota, která by se nevešla do svého místa (třeba 14,1 kW při rozběhu kompresoru), se sama zmenší.

<img src="images/mobil-v1.11.0.png" width="320" alt="CTC EcoHeat Card na telefonu">

## Poruchy a upozornění

- **Porucha čerpadla** – nad kartou se objeví kompaktní pruh v červeném rámečku: konkrétní porucha (např. „PORUCHA Vysoký tlak“, „PORUCHY Nízký průtok solanky, nízká teplota solanky“), od kdy a jak dlouho trvá („od 10:33 · trvá 42 min“) a vpravo tlačítko **Resetovat alarm**. Reset se potvrzuje v okně (Resetovat / Zrušit). Box čerpadla se orámuje červeně. Vadné čidlo se ukáže oranžově jako „UPOZORNĚNÍ“. Když text poruchy není k dispozici (bez senzoru `fault`), ukáže se počet alarmů a výzva podívat se na displej v kotelně.
- **Studená voda do radiátorů** – když hlavice chtějí teplo, ale voda do radiátorů je studená, panel Radiátory dostane žlutý rámeček, u nadpisu žlutý stav **náběh** a teplota do radiátorů zmodrá. Velikost panelu se nemění. Proč je voda studená, bývá vidět vedle u teplé vody – typicky „ohřev“, kdy čerpadlo zrovna ohřívá vodu v nádrži a radiátory počkají.

<p>
<img src="images/porucha-v1.10.0.jpg" width="600" alt="Porucha, dovolená a studená voda na počítači">
<img src="images/porucha-mobil-v1.10.0.jpg" width="240" alt="Porucha, dovolená a studená voda na telefonu">
</p>

### Text poruchy z ESPHome

Čerpadlo posílá jen počet alarmů, ne jejich text. Konkrétní poruchu jde poskládat v ESPHome z bitů registrů **551** (čidla, průtok, havarijní termostat, komunikace, pojistka) a **656–659** (alarmy tepelného čerpadla: tlaky, průtok a teplota solanky, proudy, fáze, softstartér) podle CTC *BMS parameter list*. Stačí přidat:

```yaml
sensor:
  - platform: modbus_controller
    modbus_controller_id: ctc
    id: ctc_alarm_551
    internal: true
    register_type: read
    address: 551
    value_type: U_WORD
  # stejně tak id ctc_alarm_656 … ctc_alarm_659 pro adresy 656–659

text_sensor:
  - platform: template
    name: "Porucha"
    update_interval: 30s
    lambda: |-
      const float raw[5] = {id(ctc_alarm_551).state, id(ctc_alarm_656).state, id(ctc_alarm_657).state,
                            id(ctc_alarm_658).state, id(ctc_alarm_659).state};
      for (float v : raw) if (std::isnan(v)) return {};
      struct Bit { uint8_t r; uint8_t b; const char *t; };
      static const Bit L[] = {
        {0, 0, "čidlo nádrže nahoře"}, {0, 2, "čidlo nádrže dole"}, {0, 3, "venkovní čidlo"},
        {0, 9, "průtok"}, {0, 10, "havarijní termostat"}, {0, 12, "komunikace s tepelným čerpadlem"},
        {0, 13, "spálená pojistka"}, {1, 5, "přetížení kompresoru"}, {1, 7, "vysoký tlak"},
        {1, 12, "nízký průtok solanky"}, {1, 13, "nízká teplota solanky"},
        {4, 2, "chybí fáze L1"}, {4, 3, "chybí fáze L2"}, {4, 4, "chybí fáze L3"},
        // … úplný seznam viz BMS parameter list
      };
      std::string s;
      for (const auto &x : L)
        if (((uint16_t) raw[x.r]) & (1u << x.b)) { if (!s.empty()) s += ", "; s += x.t; }
      return s.empty() ? std::string("bez poruchy") : s;
```

Text `bez poruchy` znamená, že je vše v pořádku. Tlačítko reset alarmu je v ESPHome `button` (zápis hodnoty 43605 do registru 65001).

## Instalace

**Marketplace / HACS:** přidej `https://github.com/CzechTropi/ctc-ecoheat-card` jako vlastní repozitář (kategorie *Dashboard*) a nainstaluj **CTC EcoHeat Card**.

**Ručně:** nahraj `ctc-ecoheat-card.js` do `/config/www/` a přidej zdroj `/local/ctc-ecoheat-card.js` (typ JavaScript module).

## Použití

Kartu přidej přes **Přidat kartu → CTC EcoHeat Card**. Nejlépe vypadá přes celou šířku (sekce s `column_span: 3`). Nová karta si sama najde entity, které v HA existují, a nabídne všechny termostaty.

Vizuální editor má skupiny:

- **Akce při klepnutí (volitelné)** – viz níže.
- **Měření spotřeby a účinnost** – elektrický příkon čerpadla (W, celkový, i s patronou – karta si ji odečte sama), elektřina dnes (kWh), volitelně COP kompresoru a COP dnes. Když COP nevybereš, karta ho dopočítá z tepelného výkonu a příkonu bez patrony.
- **Hlavice a dům** – termostaty (`climate`), ze kterých se počítá „hlavice chtějí teplo: X z N“, teplota doma, stav topného okruhu a počet dní dovolené. Hlavice chce teplo, když topí (`hvac_action: heating`) a v místnosti je méně, než má být. Vypnuté termostaty se nepočítají.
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
| `power` | `sensor.kotelna_prikon` | elektrický příkon čerpadla celkem (W) – karta od něj odečte patronu a ukáže **Příkon TČ** |
| `elec_today` | `sensor.kotelna_energie_dnes` | elektřina dnes (kWh) |
| `cop` | `sensor.tepelne_cerpadlo_cop` | okamžitý COP kompresoru, bez patrony (nepovinné) |
| `cop_today` | `sensor.tepelne_cerpadlo_cop_dnes` | COP dnes bez elektřiny patrony (nepovinné – jinak teplo dnes ÷ elektřina dnes) |
| `climates` | – | seznam termostatů pro počítání hlavic |
| `heads` | `sensor.topeni_hlavice_potrebuji_teplo` | počet hlavic, které chtějí teplo (jen když nejsou vybrané `climates`) |
| `water_ok` | `binary_sensor.topeni_radiatory_maji_teplou_vodu` | voda do radiátorů je dost teplá |
| `room` | `sensor.prumerna_teplota_doma` | teplota doma |
| `circuit` / `vac_days` | `sensor.tepelne_cerpadlo_topny_okruh` / `number.tepelne_cerpadlo_dovolena_pocet_dni` | stav topného okruhu (dovolená, noční útlum, vypnuto) pro stavy a dlaždici Režim topení, zbývající dny dovolené |
| `status` | `sensor.tepelne_cerpadlo_prehled` | text stavu – karta z něj pozná start, vypnuto, poruchu a výpadek spojení |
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
| `rad_flow` / `rad_return` / `rad_pump` | `sensor..._radiatory_vystup` / `..._radiatory_zpatecka` / `binary_sensor..._obehove_cerpadlo_radiatoru` | radiátory |
| `runtime` / `starts` / `heat_today` | `sensor..._kompresor_dnes` / `..._starty_dnes` / `..._teplo_dnes` | kompresor běžel, počet startů, teplo dnes |

Výchozí entity odpovídají ESPHome zařízení s názvem *Tepelné čerpadlo*. Starší zápis `entities: { power: ... }` funguje také.

### Akce při klepnutí

Klepnutí na hodnotu standardně otevře její detail. V editoru jde změnit akci na sedmi místech, kde to dává smysl:

| Klíč | Místo na kartě |
|---|---|
| `room` | teplota doma |
| `heads` | hlavice chtějí teplo |
| `status` | nadpis a stav čerpadla |
| `outside` | venkovní teplota |
| `power` | příkon, COP a COP dnes |
| `runtime` | kompresor běžel a počet startů |
| `vac_days` | dlaždice Režim topení u radiátorů – třeba otevřít popup, kde se nastavuje dovolená |

V YAML jde nastavit akci pro jakoukoli hodnotu podle klíče z tabulky výše (`tank_top`, `brine_in`, `rad_flow`, …). Podporované akce jsou stejné jako jinde v HA: `more-info`, `navigate`, `url`, `perform-action`, `none`. Tlačítka s ▾ a dlaždice Extra ohřev vždy otevírají rozbalovací menu.

### Další volby

| Klíč | Hodnoty | Význam |
|---|---|---|
| `menu_style` | `e` (výchozí), `a`, `b`, `c`, `d` | vzhled rozbalovacího menu: `e` vyjede z tlačítka, `a` seznam pod tlačítkem, `b` přepínač, `c` okno uprostřed karty, `d` seznam s nadpisem (Extra ohřev se vždy rozbalí z dlaždice) |
| `extra_step` | číslo v hodinách, výchozí krok entity (0,5) | o kolik přidá nebo ubere − / + u extra ohřevu |

## Pro jaká čerpadla

Karta je kreslená pro **CTC EcoHeat 400**: vrt, nádrž s vestavěnou spirálou na teplou vodu a jeden okruh radiátorů. Hodnocení COP vychází z katalogových hodnot tohoto modelu. Jiné čerpadlo země/voda se stejným uspořádáním ji může použít s vlastními entitami, jen hodnocení COP bude orientační.

## Přejmenování

Karta se dřív jmenovala *CTC Tepelko Card* (`custom:ctc-tepelko-card`). Starý typ karty dál funguje, nové konfigurace ale používej s `custom:ctc-ecoheat-card`.

## Licence

MIT
