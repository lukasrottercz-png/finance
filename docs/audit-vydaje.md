# Výdaje · audit před redesignem

Výchozí revize `fa72f4cfc3a84836f42ca3366679672508ff9367`, 1. prosince 2026. Aplikaci tvoří `vydaje_lukas.html` (Git blob `37041a88b3e579863ce9d5901f941b5eb0a5712a`). Značení APP_VERSION uvnitř aplikace není identifikátor revize. Rozhraní, výpočty, práce s úložišti i tiskové šablony sdílejí jediný soubor. Některé částky vznikají přímo ve funkcích renderujících HTML. Jejich plošné přepsání by zasáhlo také výpočty.

## Co musí uživatel po redesignu najít

| Záložka | Funkce a očekávané chování |
|---|---|
| Přehled | Denní rozpočet, tempo, cíl úspor, odhad mzdy, měsíční součet všech jednorázových výdajů, součty za den. Řazení od nejnovějšího data, při shodě podle číselného ID sestupně. Hledání ignoruje velikost písmen a diakritiku, požaduje všechna slova, hledá také v datu a zaokrouhlené částce. Vrací počet a součet výsledků. |
| Zadání výdaje | Přidání, úprava, kopie s dnešním datem, smazání, rychlé označení rodinného výdaje. Částka, datum s rychlou volbou, poznámka, 20 kategorií, podkategorie vestavěné i vlastní. Prvních šest použitých kategorií podle četnosti za 90 dní a poté celkově, zobrazení ve stabilním pořadí. Bez historie jsou nahoře všechny. Přepínače sdílený, mimořádný a rodinný, podíl 0–100 %. Vlastní podkategorie se obnovují i z použitých výdajů. |
| Kategorie | Výběr měsíce šipkami nebo kliknutím do skládaného sloupcového grafu. Graf až za 12 měsíců končí posledním měsícem s výdajem. Tři složky, částky a zvolený měsíc. Měsíční karta, přepínač mimořádných výdajů, průměr předchozích až šesti měsíců, změny proti průměru. Kategorie seřazené podle částky, procenta, rozbalení až na podkategorie a jednotlivé platby. |
| Trvalé | Přidání, úprava, smazání, částka, kategorie, platnost od/do, zrušení konce platnosti, rodinná platba. Aktivní a ostatní položky, lokální filtr rodinných mění zobrazený součet. Přepnutí rodinného příznaku u dříve zahájené platby uzavře původní interval a založí nový. |
| Jitka & Lukáš | Otevřené saldo celkem, rozbalení měsíců, sdílené položky a platby za Jitku, nákupy Jitky, směr vyrovnání, úhrada položky a její vrácení, uzavření a otevření měsíce. Samostatně výdaje za děti, další rodinné, příspěvek na děti a platby navíc. Dva měsíční výstupy pro tisk/PDF. Informativní report má připravený e-mail, adresu a ruční potvrzení odeslání. Dokončení vyrovnání a odeslání reportu jsou samostatné stavy. Kód obsahuje také hromadné settleAll pro otevřené sdílené položky. |
| Export | Export a import CSV, potvrzení před smazáním všech jednorázových výdajů, měsíční počty a součty, stav připojení, přihlášení/odhlášení a číslo verze. |
| Příjmy | Přidání, editace, smazání, příznak jistého příjmu, datum a popis, měsíční součty. Historické mzdy z Financí jsou pouze pro čtení. V seznamu se doplní jen pro měsíc bez jakéhokoli evidovaného příjmu. |
| Společné prvky | Šest záložek, kontextové tlačítko Přidat, návrat z formulářů, stav a ruční spuštění synchronizace, přechody do Financí, Úkolů a Poznámek, nastavení nástěnky, stavové zprávy a prázdné obrazovky. |

## Jak vznikají výsledky

- Mzda pro rozpočet je měsíční suma příjmů s výjimkou explicitního jisty=false. Při nulovém/chybějícím součtu ji může doplnit první nenulová finance.mzda v daném měsíci. Při chybějící aktuální mzdě se použije poslední známý předchozí měsíc a zobrazí se odhad. Bez historie se rozpočet nezobrazí.
- Cíl úspor = mzda × sazba / 100, výchozí sazba 30 %. Limit = mzda − dnes aktivní trvalé − cíl. Běžné výdaje zahrnují celou částku sdílených výdajů. Kategorie za_jitku je z rozpočtu vyřazena ještě před posouzením mimořádnosti. Mimořádné výdaje snižují druhý, reálný zůstatek.
- Měsíční zůstatek = limit − běžné výdaje včetně dneška. Denní rozpočet = měsíční zůstatek / počet zbývajících dní včetně dneška. „Dnes můžeš utratit“ odečítá dnešní běžné výdaje ještě od tohoto denního rozpočtu. Tempo v Kč = limit × pořadí dne / počet dní měsíce − běžné výdaje. Při nekladném limitu aplikace ukazatel tempa skryje. Částky se pro zobrazení zaokrouhlují na celé Kč, výpočty používají původní hodnoty.
- Kategorie používají měsíční překryv platnosti trvalé platby včetně obou mezí a vždy celou částku. Denní rozpočet a obrazovka Trvalé posuzují konkrétní den pomocí UTC data. Rozsah grafu určuje první a poslední jednorázový výdaj. Filtr mimořádných mění rozpad a jeho procenta, celková měsíční karta a graf dál zahrnují všechny tři složky. Pro srovnání s průměrem se vyřadí mimořádné v obou obdobích, prázdné měsíce uvnitř rozsahu vstupují do jmenovatele. Textové kategorie trvalých mapuje TRV_KAT_MAP, neznámé padají do ostatni.
- Podíl Jitky = částka × splitPct / 100. Při chybějícím, nečíselném nebo neplatném poměru se použije 50 %. Otevřené saldo = dosud nevyrovnané podíly + plná hodnota otevřených za_jitku − polovina měsíčního nároku Jitky. Globální saldo odečítá nárok jen za měsíce s otevřenými položkami. Záporné saldo obrací směr platby.
- Uzavření měsíce označí položky a zmrazí základ podílů i plateb za Jitku. Uzavřený přehled po změně nároku dál odečítá polovinu aktuálního nároku. Měsíc bez historického snímku čte součty ze záznamů. Znovuotevření odstraní snímek a vrátí příznaky. Individuální vyrovnání položky a hromadná funkce mají vlastní průběh.
- Výdaje nesené samostatně vybírá rodinny && !shared plus rodinné trvalé. Děti vymezuje kategorie deti nebo Rodina u trvalých. Přímé příspěvky a platby navíc se sčítají podle dvou samostatných klíčů. Informační report sčítá část za děti, ostatní rodinné a přímé. Tisk vyúčtování navíc počítá rozložení celkových nákladů ze sdílených částek, nákupů Jitky a samostatně nesených rodinných výdajů.
- CSV používá UTF-8 s BOM, středník a osm sloupců. Import přeskakuje nekladné částky, chybějící datum a duplicity podle trojice datum/částka/kategorie. Neznámý popisek kategorie přechází do ostatni. Starší kratší řádky jsou přípustné. Vlastní procento, mimořádnost, datum vyrovnání ani snímky se do CSV neukládají. Středníky a nové řádky v poznámce nemají samostatné escapování. Pro návrat k výchozím datům použít původní JSON.

## Datové vazby

| Soubor | Lokální klíče, pole a odběratelé |
|---|---|
| vydaje_data.json | Drive ↔ lkv3, pole záznamů s id, amount, catKey, subcat, note, date, shared, rodinny, mimoradny, splitPct, jitkaSettled, settledDate. Starší záznamy obsahují jen část polí. Čte i finance_tracker.html. |
| trvale_data.json | Drive ↔ lk_trvale, pole id, nazev, castka, kat, od, do, rodinne. Sdílený vstup pro Finance. |
| prijmy_data.json | Drive ↔ lk_prijmy, pole id, date, label, castka, jisty. Sdílený vstup pro Finance. |
| finance_data.json | Finance zapisují, Výdaje pouze čtou. Lokální kopie lk_finance_cache. Pro Výdaje jsou významné date a mzda. Chybějící soubor ponechá lokální kopii. |
| vydaje_config.json | Objekt savingsRate, jitkaClaims, jitkaSettlements, jitkaEmail, jitkaReportSent, updatedAt. Měsíční mapy mají klíč YYYY-MM. Snímek má baseShare, zBase, claimM, netM, settledAt. V lokálním úložišti samostatné klíče vyd_*. Drive vyhraje při novějším i stejném updatedAt, čte jen přítomná podporovaná pole. Uložení sestaví celý objekt. |
| data.json | Volitelný zápis dlaždic today, pace a savings pro nastenka.html přes GitHub API. V PUT není určena větev. Nastavený token tedy i z vývojové kopie může zapsat do výchozí větve. Opakování identické hodnoty omezuje časová podmínka 30 minut. |

Google Identity Services zajišťuje přihlášení se scope drive.file. Aplikace uchovává stav připojení, token a expiraci, ID souborů drive_id_*, základ posledního sloučení sync_base_* a vlastní podkategorie custom_subs_*. Filtr rodinných trvalých a údaje pro nástěnku zůstávají na zařízení. Při hledání stejnojmenných souborů používá uložené ID nebo nejnověji změněný soubor.

Tři pole mají samostatnou frontu pro každý soubor. Sloučení porovná lokální kopii a poslední známý základ se vzdálenou verzí. Klíčem je ID nebo serializovaný celý záznam. Lokální editace vítězí nad konkurenční editací stejného ID. Lokální smazání se uplatní proti nezměněné vzdálené položce. Vzdálená editace proti lokálnímu smazání přežije. Bez základu má při shodném ID přednost vzdálená verze. Fronta působí uvnitř jedné instance aplikace. Načtení může při rozdílu zapisovat. Přihlášení také ukládá, ruční obnova načítá pět souborů. Návrat do viditelné karty po minutě aktualizuje tři pole, při aktivním formuláři chrání rozpracovaný vstup před překreslením.

## Místa citlivá na redesign

1. Editace výdaje sestavuje nový objekt a může přitom vypustit původní jitkaSettled, settledDate i neznámá pole. Editace trvalé platby generuje nové ID. Náhled obrazovky proto nesmí používat uložení jako způsob inicializace formuláře.
2. CSS třídy a DOM ID místy nesou stav. U rodinné trvalé platby se ukládaná hodnota čte z třídy on. Některé obsluhy se sestavují jako onclick v řetězcích. Zachovat vazbu kliku, návrat po akci i potvrzovací dialogy.
3. Přehled, rozpočet, Kategorie a vyúčtování legitimně ukazují odlišné součty. Jeden společný nově napsaný agregátor by změnil význam čísel.
4. Vývojová větev izoluje kód. Pro data je potřeba samostatný lokální původ a profil bez tokenů nebo testovací náhrady služeb. Do veřejného náhledu ani do Gitu nevkládat soukromé zálohy.
5. Opravy nalezených odlišností vyhodnotit samostatně po redesignu. Výchozí test zachycuje chování před změnou.

## Testy a převzetí redesignu

Z kořene větve spustit `node --test tests/vydaje.test.cjs`. Sada používá vestavěné moduly Node, původní skript aplikace, datum 15. 6. 2026 a časové pásmo Europe/Prague. Úložiště, síťové služby, dialogy a tisk jsou v testech izolované. Archivní scénář načítá tři JSON soubory přítomné v této revizi repozitáře. Test zahrnuje 79 výdajů, 11 trvalých plateb a 3 záznamy Financí. Zbývající scénáře používají syntetická data. Běh 1. 12. 2026 prošel 13/13. Produkční OAuth, doručení e-mailu, výsledek tisku a fyzické klikání v prohlížeči tento běh nepokrývá.

| Krok | Podmínka pro další krok |
|---|---|
| 1. Výchozí stav | Větev redesign/vydaje-clean-finance z auditované revize. Spustit sadu před každou úpravou. Pro plné historické srovnání použít dvě izolované kopie stejných pěti JSONů, stejné datum, pásmo a sazbu. Úplná novější soukromá sada nebyla při auditu dostupná. |
| 2. Kontrolní průchod v prohlížeči | Na původní verzi projít šest záložek, oba formuláře evidence a formulář výdaje, rozbalení kategorií, šipky a sloupce grafu, přepínače, výdaj jako kopii, dialogy a oba reporty. Zaznamenat částky za každý měsíc, obě verze rozpadu kategorií, saldo, zmrazené základy, denní rozpočet a obsah CSV. Po prostém prohlížení ověřit identitu dat. |
| 3. Vzhled | Začít společnými barvami, povrchy, typografií, mezerami a navigací. Clean Finance má zvýraznit částky, stav vyrovnání a tři druhy výdajů v grafu. Tmavá varianta podle systémové preference přes prefers-color-scheme obejde změnu konfigurace. Barvu stavu doprovází text či znaménko. Tiskové výstupy prověřit na bílém papíře. |
| 4. Jedna záložka na změnu | Přenášet pouze prezentační styly včetně inline barev z generovaného HTML. Po každé záložce spustit testy a zopakovat její uživatelské kroky. Porovnat položky, částky, pořadí, účinky uložení a graf na úzkém mobilu i desktopu ve světlém i tmavém zobrazení. |
| 5. Před schválením | Na kopiích stejné historie musí vycházet všechny částky shodně a při stejných úkonech musí vznikat stejné změny JSON (čas a nová ID porovnat při stejných hodinách). V testovací náhradě Drive ověřit také offline návrat, souběžnou editaci, expiraci tokenu a obnovení záložky při psaní. Ověřit tisk do PDF, český obsah připraveného e-mailu a import/export na kopii. |
| 6. Předání | Ukázat náhled z vývojové větve. Samostatně schválit změny před sloučením a nasazením. Návrat k předchozímu vzhledu řešit revertem prezentačních commitů. Pro návrat vzhledu se neobnovují starší finance ani data nástěnky. |

## Rejstřík funkcí

Čísla řádků odkazují na výchozí revizi vydaje_lukas.html. Pojmenované vnořené funkce jsou uvedené u příslušného celku. Mezi anonymní obsluhy patří událost visibilitychange na řádku 2608, akce položek menu, zpětná volání přihlášení, čtení souboru a obsluhy v generovaném HTML.

### Číselníky a přepínače

toggleShared (214), toggleMimoradny (224), toggleRodinny (232).

### Úložiště, sloučení, přihlášení a nástěnka

ghToken (279), isConnected (280), gisReady (281), ensureTokenClient (283), getAccessToken (290), driveApi (310), driveIdKey (324), driveFindFile (326), driveReadJSON (342), driveWriteJSON (351), saveAll (371), syncKey (382), getSyncBase (383), setSyncBase (386), mergeArrays (388), changedLocally (391), driveSyncArray (411), ghLoad (431), ghSave (439), ghSaveTrvale (451), ghLoadTrvale (457), ghSavePrijmy (464), ghLoadPrijmy (470), ghLoadFinance (478), ghLoadCfg (485), ghSaveCfg (502), updateSyncIcon (511), connectGoogle (519), disconnectGoogle (528), setNastenkaToken (538), nastenkaTiles (548), b64EncodeUtf8 (565), syncNastenkaTiles (567).

### Rozpočet, formátování a synchronizace

daysLeftInMonth (595), monthlyIncomeTotals (602), currentMzda (615), budgetInfo (626), setJitkaEmail (659), getJitkaEmail (668), setSavingsRate (672), budgetBannerHtml (682), paceBarHtml (698), fmt (719), today (720), catByKey (721), splitPctOf (722), jShare (723), splitLabel (724), syncNow (726), showToast (735).

### Navigace a trvalé platby

tab (747), isActive (763), toggleTrvaleHideRodinne (772), renderTrvale (778), openEditTrvala (817), buildTrvalaForm (825), vymazatDo (868), toggleTrvalaRodinne (873), saveTrvala (881), deleteTrvala (917), closeTrvale (925), openAddTrvala (936).

### Příjmy

renderPrijmy (946), showPrijemMenu (993), openAddPrijem (1013), openEditPrijem (1022), togglePrijemJisty (1031), buildPrijemForm (1038), savePrijem (1066), deletePrijem (1084), closePrijem (1092).

### Výdaj a podkategorie

goHome (1103), openAdd (1110), buildAddForm (1117), catBtn (1133), dayOffsetKey (1170), setDtOffset (1171), updateDtUI (1172), loadCustomSubs (1184), saveCustomSubs (1201), splitCatsByUsage (1207), toggleCatMore (1224), pickCat (1232), renderSubcats (1243), addCustomSub (1282), deleteCustomSub (1294), pickSub (1301), toggleRodinnyInline (1312), showExpMenu (1322), showTrvalaMenu (1347), openEditExp (1368), doSave (1419).

### Přehled

renderHome (1459), renderPrehled (1478), normSearch (1502), onExpSearch (1503), expMatches (1508), prehledListHtml (1514).

### Kategorie

shiftMonthKey (1559), monthLabel (1564), katMonthBounds (1568), katShift (1574), katToggleMim (1581), katPick (1582), katMonthData (1589), add (1591), katAvg (1615), katDiffHtml (1629), katChart (1638), renderKat (1669), toggleKatSubs (1766).

### Rodinné náklady a vyúčtování

trvalaActiveInMonth (1775), famForMonth (1784), directForMonth (1806), renderJitka (1817).

### Tisk a e-mail

printMonth (2114), row (2133), printDirectMonth (2317), section (2324), sectionText (2347).

### Stav měsíců a položek

toggleJitkaMonth (2402), toggleReportSent (2411), settleExp (2419), unSettleExp (2424), monthIsFullySettled (2429), snapshotMonth (2434), settleMonth (2443), unsettleMonth (2461), setJitkaClaim (2473), settleAll (2481).

### Přenos dat a start aplikace

renderExport (2492), delExp (2527), importCSV (2533), handleImport (2538), exportCSV (2587), clearAll (2600), startupSync (2619).

