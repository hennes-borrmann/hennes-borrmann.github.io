// Öffentliche Typen des Audio-Moduls.

export type MusicId = 'menu' | 'werkshof' | 'klippe' | 'glut' | 'nacht' | 'wolken' | 'riff' | 'eis' | 'mond' | 'hafen' | 'vulkan' | 'ruine' | 'gewitter' | 'dschungel' | 'spiegel' | 'wueste' | 'zimmer' | 'rummel' | 'magnet' | 'gipfel' | 'neon' | 'talsperre' | 'kristall' | 'baum' | 'daecher' | 'rampe' | 'kippbrett' | 'orgel' | 'seife' | 'uhrturm' | 'flipper' | 'zirkus' | 'krater' | 'lindner' | 'hoelle' | 'aufab' | 'results' | 'schanze';

export type SfxName =
  | 'ui-click'
  | 'ui-back'
  | 'join'
  | 'ready'
  | 'count'
  | 'go'
  | 'boost' // Boost-Feld oder Item "Zisch"
  | 'turbo1'
  | 'turbo2'
  | 'turbo3' // Mini-Turbo nach Drift, je Stufe kräftiger/höher
  | 'drift-start'
  | 'pickup' // Item-Kiste eingesammelt
  | 'roulette-tick' // Auslosung läuft (wird ~12×/s aufgerufen)
  | 'item-ready' // Auslosung fertig
  | 'use-tire' // Rollreifen abgefeuert
  | 'use-oil' // Ölfleck abgelegt (Platsch)
  | 'use-top' // Brummkreisel (zielsuchend, surrt) gestartet
  | 'use-guard' // Stoßfänger (Schutz) aktiviert
  | 'use-emp' // Kurzschluss (elektrischer Schlag für die Gegner)
  | 'use-smoke' // Nebelkerze (Zischen, Puff)
  | 'use-auto' // Autopilot übernimmt: Servo surrt an, zwei Klicks, aufsteigender Dreiklang wie eine Bordansage (~0,5 s)
  | 'auto-end' // Autopilot gibt ab: zwei fallende Töne, „bi-bu“ (~0,3 s)
  | 'use-robot' // Kugel: das Kart rollt sich zusammen – zwei Servos surren hoch, vier Teile rasten ein, Hydraulik zischt, zum Schluss piept er „bi-bup“ (~0,65 s)
  | 'robot-step' // Kugel: sie landet und springt auf – kurzes, metallisches Stampfen (~0,15 s)
  | 'robot-jump' // Kugel: Satz nach vorn – Hydraulikstoß, Schlag, dann laufen die Servos rückwärts und es rastet ein (~0,7 s)
  | 'use-glue' // Kleber: die Pistole klappt aus – Servo, Scharnier klackt, die Kartusche schmatzt (~0,45 s)
  | 'glue-shot' // Kleber: der Klumpen verlässt die Düse – nasses „Pflopp“ (~0,3 s)
  | 'glue-hit' // Kleber: er klatscht auf – „Platsch“, dann zwei Tropfen (~0,45 s)
  | 'use-kite' // Abschleppdrache steigt auf (Flattern, Sirren der Schnur)
  | 'use-hook' // Enterhaken: die Figur holt aus – die Leine rauscht aus der Hand, der Haken klirrt leise (~0,3 s)
  | 'hook-swing' // Enterhaken: ein Umlauf des Lassos – weiches „Wuuf“ der Leine; die Tonhöhe kommt beim Aufruf mit (pitch, steigt mit dem Tempo;
  //               wird rund viermal in zwei Sekunden aufgerufen, immer dichter) (~0,25 s)
  | 'hook-throw' // Enterhaken: Wurf – ein Peitschen, dann sirrt die auslaufende Leine nach oben (~0,5 s)
  | 'hook-latch' // Enterhaken: der Haken sitzt – helles, metallisches „Zack“ mit dumpfem Schlag, die Leine schnarrt straff nach (~0,4 s)
  | 'hook-tug' // Enterhaken: ein Griff beim Heranziehen – kurzes Knarzen der Leine mit einem Ruck (wird alle 0,4 s aufgerufen) (~0,16 s)
  | 'hook-off' // Enterhaken: die Leine ist los – sie schnalzt zurück, ein kleines Klirren (~0,25 s)
  | 'use-rocket' // das Kart verwandelt sich in eine Rakete: Servos surren, sieben Teile rasten metallisch ein, zum Schluss zischt die Düse an (~1,1 s)
  | 'use-wing' // Gleiter: Absprung – Luftstoß nach oben, ein steigender Pfiff, Stoff flattert kurz (~0,6 s)
  | 'use-gold' // Get Gold: Korken ploppt, dann gluckert es fünfmal, immer tiefer, zum Schluss ein zufriedenes „Ah“ (~0,85 s)
  | 'use-drill' // Bohrer: hochnehmen (er wächst mit einem Schwupp), ausholen, „Ratsch“ in die Erde, der Motor springt an (~0,85 s)
  | 'drill' // Bohrer: ein Stoß Bohrgeräusch – kreischendes Sägezahn-Mahlen mit Erdknirschen; die Tonhöhe kommt beim Aufruf mit
  //          (pitch, steigt mit dem Tempo); wird alle 0,06 … 0,2 s aufgerufen und verschmilzt zu einem Dauerton (~0,2 s)
  | 'drill-rumble' // Bohrer: Grollen unter dem eigenen Kart, er kommt gleich – tiefes Beben, dazwischen reißt der Asphalt (~1,3 s)
  | 'drill-burst' // Bohrer: er bricht durch die Fahrbahn – Krachen, Geröll, ein Kreischen, das nach oben fährt (~0,5 s)
  | 'drill-blast' // Bohrer: Explosion – dumpfer Schlag, langes Grollen, Erdklumpen prasseln herab, ein Blechteil klingelt (~1,4 s)
  | 'gold' // Get Gold: ausgetrunken – heller, glänzender Dur-Akkord, der aufwärts aufgeht, mit Glitzern (~1,1 s)
  | 'gold-end' // Get Gold ist abgelaufen: der Akkord rutscht weich abwärts, ein Hauch Glitzern verweht (~0,5 s)
  | 'gold-ram' // ein Gold-Kart haut ein anderes um: dumpfer, schwerer Stoß mit metallischem Nachklang (~0,4 s)
  | 'gold-ping' // ein Item prallt an einem Gold-Kart ab: hohes, glockiges „Pling“ (~0,4 s)
  | 'rocket-launch' // die Rakete hebt ab: Zündknall, Fauchen, das nach oben zieht (~1,1 s)
  | 'rocket-incoming' // eine fremde Rakete stürzt auf dich herab: ein Pfeifen, das bis zum Einschlag (1 s) hinabfällt
  | 'rocket-hit' // die Rakete schlägt ein: großer, dumpfer Knall mit Krachen und nachprasselnden Trümmern (~1,2 s)
  | 'warn' // ein Brummkreisel hat dich im Visier (kurzer Warnton, wiederholt)
  | 'hit' // eigenes Kart getroffen, schleudert
  | 'guard-block' // Treffer vom Stoßfänger abgefangen (metallisches Klonk)
  | 'stall' // vom Kurzschluss erwischt (Motor stottert)
  | 'bump' // Rempler Kart an Kart
  | 'wall' // Bande berührt
  | 'land' // Landung nach Sprung
  | 'fall' // in den Abgrund gefallen
  | 'respawn' // zurück auf die Strecke gesetzt
  | 'lap' // neue Runde
  | 'final-lap' // letzte Runde beginnt (kurzer Jingle)
  | 'finish' // Ziel erreicht
  | 'draft' // aus dem Windschatten ausgeschert: kurzer Sog (leiser als ein Schub)
  | 'geyser' // ein Geysir bricht aus: Zischen und Fauchen, gut eine Sekunde
  | 'bomb' // eine Lavabombe schlägt ein: dumpfer Schlag, Zischen
  | 'honk' // ein Bus oder Taxi hupt, weil man es berührt
  | 'pass' // dicht an einem Fahrzeug vorbeigezogen: kurzer Fahrtwind
  | 'burn' // das Kart fährt durch Lava: Zischen (wird etwa 3×/s aufgerufen)
  | 'press' // eine Stampfpresse schlägt herunter: schwerer metallischer Schlag
  | 'splash' // das Kart fährt durch Wasser: Platschen (wird etwa 3–4×/s aufgerufen)
  | 'wings' // die Gleitflügel klappen aus (Abflug von der Rampe): Schnappen von Stoff, kurzes Aufrauschen
  | 'ring' // durch einen Schubring geflogen: Gleitton in hellen Glanz-Zweiklang, Schubrauschen (auch fremde Karts)
  | 'lift' // in einen Aufwind geraten: weiches Aufrauschen, das nach oben zieht
  | 'dive' // das Kart taucht ein: satter Platscher, Schlucken, Gurgeln, tiefes Ausklingen (~0,55 s; der Unterwasser-Filter schließt dabei)
  | 'surface' // das Kart durchbricht die Oberfläche nach oben: Schwappen, Aufrauschen, hauchiges „Luft!", abperlende Tropfen (~0,5 s)
  | 'bubbles' // ein Blasenschlot beginnt zu blasen: Brodeln, immer dichter aufsteigende kleine Blasen (~0,9 s; ortsfest, auch aus der Ferne leise)
  | 'blubb' // vom Blasenschlot angehoben: flatterndes „Bl…", runder steigender Grundton, Plopp am Ende (~0,45 s)
  | 'avalanche' // eine Lawine geht nieder (ortsfest, auch aus der Ferne leise): Grollen schwillt an und hält bis ~2 s, Schneerauschen, polternde Brocken, weicher Ausklang (~3 s)
  | 'snow' // das eigene Kart steckt in der Lawine: dumpfes Wummern und Prasseln (wird etwa alle 0,3 s aufgerufen und verschmilzt zu einem Dröhnen)
  | 'icicle' // ein Eiszapfen schlägt ein (ortsfest): scharfes Knacken, glasiges Nachklingen, klirrende Splitter (~0,4 s)
  | 'launch' // eine Sprungplatte schleudert das Kart hoch (Mond): satter Federschlag, Druckluft-Zischen, dann ein schwebend aufsteigender Ton (~1 s)
  | 'meteor' // ein Meteorit schlägt ein (ortsfest): kurzes fallendes Heulen, ab 0,3 s dumpfer Einschlag, nachrieselndes Geröll (~1 s)
  | 'gust' // Sturmhafen: eine Böe setzt ein (ortsfest, auch aus der Ferne leise): Fauchen schwillt in ~0,5 s an, Pfeifen in der Takelage, klappernde Leinen, verweht (~1,2 s)
  | 'storm' // Sturmhafen: das eigene Kart steckt in der Böe: Windrauschen mit Druck und Knattern (wird etwa alle 0,3 s aufgerufen und verschmilzt zu einem Bett)
  | 'crumble' // Vulkaninsel: eine Platte der Fahrbahn beginnt zu bröckeln, 2,5 s bevor sie bricht (ortsfest): Knirschen und Knacken, immer dichter, anschwellendes Grollen, fallende Brocken (~2,3 s)
  | 'crack' // Vulkaninsel: die Platte bricht weg und stürzt in die Lava (ortsfest): trockener Bruch, polternde Schollen, ab ~0,6 s dumpfes Platschen und Zischen aus der Tiefe (~1,4 s)
  | 'collapse' // Vulkaninsel: die Hängebrücke stürzt ein (ortsfest, auf der ganzen Insel zu hören): reißende Seile, splitterndes Holz, klappernd fallende Bohlen mit Echo (~2,2 s)
  | 'drain' // Vulkaninsel: die Lavaröhre läuft leer und ist frei (ortsfest, auf der ganzen Insel zu hören): Gurgeln, das nach unten abzieht, Zischen, zum Schluss ein heller aufsteigender Glanz (~2 s)
  | 'riftwarn' // Zeitriss-Ruine: drei Sekunden vor dem Sprung der Zeit – tiefer, schwebender Gong, ein Uhrwerk zieht immer schneller auf, ein Glaston steigt (überall gleich laut, ~2,7 s)
  | 'rift' // Zeitriss-Ruine: die Zeit reißt, die Welt springt ins andere Zeitalter – heller Riss nach oben, schimmernder Nachhall gleitet hinab, weicher Tiefton-Stoß (überall gleich laut, ~1 s)
  | 'thunder' // Gewitterkamm: ein Blitz schlägt auf der Bahn ein (ortsfest, auf dem ganzen Kamm zu hören): heller, peitschender Knall, sofort rollendes, dunkles Krachen und Poltern (~1,5 s)
  | 'rod' // Gewitterkamm: ein Blitz fährt in einen Blitzableiter, das Ladefeld steht (ortsfest): dünner Knall, nachklingender Mast, surrendes, absteigendes Britzeln (~0,9 s)
  | 'rumble' // Gewitterkamm: fernes Donnergrollen nach einem Wetterleuchten (überall gleich laut): tiefes, weiches Rollen ohne Knall, an- und abschwellend (~2,2 s)
  | 'charge' // Gewitterkamm: das Kart wird im Ladefeld aufgeladen (Schub): aufsteigendes, knisterndes, surrendes „Bzzzing“ (~0,56 s)
  | 'raft' // Dschungel-Fluss: das Kart rollt auf ein (anderes) Floß – hohles Holzrumpeln: zwei, drei dumpfe Holzschläge, Wasserschwapp (~0,32 s)
  | 'rapids' // Dschungel-Fluss: das eigene Kart fährt auf dem Fluss: Wasserrauschen mit Gluckern und Plätschern (wird etwa alle 0,35 s aufgerufen und verschmilzt zu einem Bett)
  | 'falls' // Dschungel-Fluss: das Tosen des Wasserfalls (ortsfest, in der Nähe etwa alle 0,5 s aufgerufen und verschmilzt zu einem tiefen, breiten Donnern)
  | 'portal' // Spiegelkabinett: ein Kart fährt durch ein Portal, das vorwärts führt (Abkürzung): Sog, dann ein gläserner Zweiklang, der aufwärts aufgeht (~0,6 s)
  | 'mirror' // Spiegelkabinett: ein Kart fährt durch ein Portal, das zurückwirft (Falle): Sog, dann rutscht der gläserne Klang schwebend abwärts, dumpfer Plopp (~0,7 s)
  | 'shimmer' // Spiegelkabinett: in einem Rahmen erscheint oder verschwindet ein Spiegel (ortsfest, bis ~110 m zu hören): leises, zufällig gestreutes Glitzern hoher Glastöne (~0,45 s)
  | 'whistle' // Wüstenexpress: die Lok pfeift (ortsfest an der Lok, alle 11 s, bis ~220 m zu hören): hauchiger Zweiklang in kleiner Terz, steht und gleitet abreißend hinab (~1,1 s)
  | 'trainpass' // Wüstenexpress: ein Zug rollt dicht am eigenen Kart vorbei (ortsfest, etwa alle 0,45 s aufgerufen): tiefes Rollen mit „ta-tack“ der Schienenstöße, verschmilzt zu einem Bett
  | 'board' // Wüstenexpress: ein Kart rollt über die Rampe aufs Wagendach: Blechscheppern, polternde Schläge, heller Akzent (~0,5 s)
  | 'rattle' // Wüstenexpress: das eigene Kart fährt über die Wagendächer (etwa alle 0,3 s aufgerufen): hohles Rattern auf Bohlen und Blech, verschmilzt zu einem Bett
  | 'shrink' // Riesenkinderzimmer: ein Kart schrumpft (durch den blauen Ring gefahren): Gleitton rutscht hinauf und wird dünn, Zip, winziges Pling (~0,45 s)
  | 'grow' // Riesenkinderzimmer: ein Kart wächst (durch den orangen Ring gefahren): Gleitton rutscht hinab und wird breit, Zip, rundes Bwomm (~0,55 s)
  | 'sizeend' // Riesenkinderzimmer: ein Kart ist wieder normal groß: weiches Plopp mit kurzem Nachfedern (~0,25 s)
  | 'smash' // Riesenkinderzimmer: ein riesiges Kart bricht durch die Bauklotz-Mauer: dumpfer Stoß, elf helle Holzklötze poltern auseinander (~0,75 s)
  | 'latch' // Achterbahn-Rummel: ein Kart rollt auf die Schienen und rastet ein: zwei kurze Stahlschläge, trockenes Einrasten, heller Nachklang (~0,35 s)
  | 'coaster' // Achterbahn-Rummel: das eigene Kart rollt auf den Schienen: tiefes Rollen, mitschwingendes Holz, unregelmäßige Schienenstöße (wird etwa alle 0,4 s aufgerufen, solange es darauf ist, und verschmilzt zu einem Bett)
  | 'chain' // Achterbahn-Rummel: die Kette des Lifthügels rattert unter dem eigenen Kart: trockenes Klack-klack der Rücklaufsperre über leisem Kettensurren, 1–3 kHz (wird etwa alle 0,22 s aufgerufen)
  | 'kick' // Achterbahn-Rummel: ein Schubmagnet zieht an und ruckt das Kart nach vorn (zusätzlich zum Schub-Geräusch): brummender Magnet-Einsatz, der in einen hellen Schnalzer umschlägt, „Zzzack“ (~0,4 s)
  | 'crest' // Achterbahn-Rummel: das eigene Kart kippt schnell über eine Kuppe in die Abfahrt: Luftholen (Rauschen steigt), dann fallendes „Whuuu“ wie eine Lotusflöte (~0,7 s)
  | 'clamp' // Magnetwerk: das eigene Kart fährt in die Magnettrommel ein, die Magnete packen es: sattes, metallisches „Klonk“ mit kurzem Zupacken des Felds (~0,3 s)
  | 'hum' // Magnetwerk: das eigene Kart fährt in der Trommel: tiefes Netzbrummen der Magnete mit Obertönen, das leicht schwebt (wird etwa alle 0,4 s aufgerufen und verschmilzt zu einem Bett; der Pegel des Aufrufs trägt die Verdrehung – an der Decke lauter und heller)
  | 'magnetoff' // Magnetwerk: eine Deckenplatte schaltet ab (ortsfest, bis ~120 m zu hören): Klack des Schützes, dann ein fallender elektrischer Seufzer (~0,6 s)
  | 'magneton' // Magnetwerk: die Deckenplatte schaltet wieder an (ortsfest): ein steigender Einschaltton, der in einen hellen Klack des Ankers mündet (~0,35 s)
  | 'blast' // Kristallmine: eine Sprengladung geht hoch (ortsfest, weit zu hören): harter Knall, tiefe Druckwelle, nachrieselndes Geröll mit Hall im Stollen (~1,6 s)
  | 'siren' // Kristallmine: das Sprenghorn warnt 2,5 s vor einer Sprengung (ortsfest): drei kurze, heisere Hornstöße (~1,3 s)
  | 'rubble' // Kristallmine: im Sprengort bricht das Hangende nach (ortsfest): Grollen, polternde Brocken, rieselnder Staub (~1,4 s)
  | 'lore' // Kristallmine: das eigene Kart rattert in der Lore über das Grubengleis (wird etwa alle 0,4 s aufgerufen und verschmilzt zu einem Bett): tiefes Rollen, blechernes Klappern, Schienenstöße
  | 'creak' // Baumkronenpfad: eine Hängebrücke knarzt am Ende eines Pendelschlags (ortsfest, bis ~80 m): Holz reibt an Holz – ein tiefer, stockender Ton, der etwas absinkt, darüber das Quietschen des gespannten Seils (~0,7 s)
  | 'trambell' // Dächerjagd: die Straßenbahn klingelt (ortsfest an ihrer Spitze, bis ~90 m): zwei helle Schläge auf eine Glocke – „bimm-bimm“ (~0,5 s)
  | 'bells' // Dächerjagd: ein Schlag einer Kirchenglocke im Turm (ortsfest, weit zu hören): Schlagton mit Unterton, kleiner Terz, Quinte und Oktave, langer Nachhall (~2,6 s); drei Glocken reihum (G, H, D)
  | 'cone' // Baumkronenpfad: ein Tannenzapfen schlägt auf dem Waldweg auf (ortsfest): kurzes Nadelrascheln, dann ein hölzernes „Plock“ mit dumpfem Bauch und ein paar abspringenden Schuppen (~0,35 s)
  | 'beep' // Startrampe: der Countdown piept über die Lautsprecher des Platzes (die letzten zehn Sekunden vor jedem Start, überall zu hören): sauberer Piepton mit leisem Nachhall (~0,3 s)
  | 'liftoff' // Startrampe: eine Rakete hebt ab (ortsfest an der Rakete, auf dem ganzen Platz zu hören): Zündstoß, brüllende Triebwerke, Knattern des Abgasstrahls, dann leiser und dunkler (~4 s)
  | 'crawler' // Startrampe: der Raupentransporter fährt (ortsfest, etwa alle 0,42 s, solange man in der Nähe ist): Dieselbrummen und das Rasseln der Kettenglieder (verschmilzt zu einem Bett)
  | 'boing' // Trampolin: ein Kart federt (auch fremde): dumpfer Tuchschlag, ein federnd hochschnellender Ton mit Wackeln, das Klirren der Federn (~0,5 s); Tonhöhe nach Stärke (pitch)
  | 'boing-perfect' // Trampolin, perfekt getimt: derselbe Federschlag, heller, dazu ein aufsteigender Glitzer-Dreiklang und ein Schubrauschen (~0,7 s)
  | 'flipper' // Flipperhalle: ein Flipperarm schlägt (ortsfest am Arm): hartes Klacken der Spule, dumpfer Schlag, metallisches Nachklingen (~0,3 s)
  | 'bumper' // Flipperhalle: ein Pilzbumper stößt ein Kart ab (ortsfest am Pilz): elektrischer Knall mit Brummen, heller Glockenton mit Quinte (~0,4 s)
  | 'ball' // Flipperhalle: die Stahlkugel rollt in der Nähe (ortsfest an ihr, etwa alle 0,35 s): tiefes Rollen mit metallischem Klirren (verschmilzt zu einem Bett)
  | 'ballwarn' // Flipperhalle: die Kugel kommt gleich über die Fahrbahn vor dem eigenen Kart: zweimal ein heller Zweiklang wie eine Spielhallenglocke (~0,45 s)
  | 'multiball' // Flipperhalle: Multiball beginnt (überall zu hören): Sirene nach oben, dann ein schneller Dur-Lauf über zwei Oktaven mit Glitzern (~1,3 s)
  | 'ratchet' // Kippbrett: Ansage vor dem Kippen (ortsfest in der Mitte des Bretts, im ganzen Park): eine Sperrklinke rattert immer dichter über ein Zahnrad, darunter ächzt das Brett (~2 s)
  | 'tilt' // Kippbrett: das Brett kippt (ortsfest, 3,5 s): langes tiefes Knarzen, nachgebende Bohlen, Rumpeln, mahlende Zahnstangen, am Ende ein dumpfer Stoß
  | 'marble' // Kippbrett: eine Stahlkugel rollt los (ortsfest an ihr, ~2,4 s): schweres Rollen über Holz, Klopfen der Fugen, leiser metallischer Nachklang
  | 'organkey' // Orgelwerk: ein Kart rollt auf eine Taste der Tastenbrücke (auch fremde): kurzer Orgelton aus drei Pfeifenreihen mit „Spucken“ und Tastenklack (~0,4 s); Tonhöhe pitch (1 = a')
  | 'inhale' // Orgelwerk: die Pfeifen im Windschacht holen Luft (ortsfest, zwei Schläge bevor sie blasen): anschwellendes Einatmen, Ansaugen der Bälge (~0,8 s)
  | 'pipes' // Orgelwerk: die Pfeifen im Windschacht blasen (ortsfest, auf der Eins jeder Viertaktgruppe): tiefer Orgelakkord in a-Moll mit fauchendem Wind (~2,4 s)
  | 'timpani' // Orgelwerk: ein Kart federt auf einer Pauke (auch fremde): gestimmter Kesselton mit dumpfem Anschlag, dann ein abschwellender Wirbel (~1 s); Tonhöhe nach Stärke (pitch)
  | 'timpani-perfect' // Orgelwerk, perfekt getimt: der Wirbel schwillt an, zweiter Schlag und Schubrauschen (~1,1 s)
  | 'drawstop' // Orgelwerk: der Registerzug an der Mündung zum Windschacht wird gezogen (pitch 1: Schleifen, hölzernes Klonk, Wind strömt ein) bzw. hineingeschoben (pitch < 1: tiefer, ohne Wind)
  | 'blase' // Seifenwerk: eine Seifenblase schließt ein Kart ein (auch fremde) bzw. es fliegt durch einen Pustering (pitch höher): wabbelnd hinaufgleitender Ton, Schimmer (~0,4 s)
  | 'blase-platzt' // Seifenwerk: die Blase platzt (an der Landung oder getroffen): trockenes „Plopp“, Sprühnebel, abperlende Tröpfchen (~0,25 s)
  | 'schaum' // Seifenwerk: ein Schaumberg quillt aus seinem Gitter (ortsfest): dumpfes Aufwallen mit Blubbern (~0,9 s)
  | 'escapement' // Uhrturm: das Hemmungsrad rückt einen Zahn weiter (ortsfest an ihm, alle 0,5 s): abwechselnd ein heller „Tick“ und ein tieferes „Tack“ mit dumpfem Nachdruck des Rads (~0,2 s)
  | 'chime' // Uhrturm: Viertelstunden-Geläut, wenn der Minutenzeiger losschwenkt (ortsfest am Zifferblatt, überall zu hören): vier kleine Glocken in d-Moll, vier Fassungen reihum (~3,2 s)
  | 'hourchime' // Uhrturm: Stundengeläut vor dem Glockenschlag (ortsfest am Zifferblatt, überall zu hören): zwei Gänge der kleinen Glocken, der zweite endet auf dem Grundton (~4,6 s)
  | 'handclunk' // Uhrturm: der Minutenzeiger rastet ein (ortsfest an seiner Achse): Sperrklinke, schwerer Eisenschlag, der Balken schwingt nach (~1 s)
  | 'hourbell' // Uhrturm: die große Glocke schlägt die Stunde (ortsfest in der Glockenstube, überall zu hören) – das ist der Stoß: tiefer Schlag mit langem Nachklang (~5 s)
  | 'gatebell' // Uhrturm: die Schranke der Zeigerbrücke bimmelt, kurz bevor sie schließt (ortsfest an ihr): helles, rasches Läuten (~2,8 s)
  | 'kanone' // Zirkuskuppel: die Kanone schießt ein Kart ab (ortsfest an der Mündung, im ganzen Zelt): dumpfer Knall mit Druckstoß, Pulverzischen, Nachhall unter der Kuppel (~1,4 s)
  | 'trommel' // Zirkuskuppel: Trommelwirbel – gleich zielt die Kanone auf das Podest (ortsfest an der Kanone, im ganzen Zelt): Wirbel, der anschwillt, am Ende ein Beckenschlag (~1 s)
  | 'tusch' // Zirkuskuppel: Volltreffer – ein Kart landet aus der Kanone auf dem Podest: Tusch der Kapelle, drei Blechbläser-Akkordschläge mit Beckenschlag (~1,2 s)
  | 'wind' // Fahrtwind im Gleitflug, nur eigenes Kart (wird etwa alle 0,42 s aufgerufen und verschmilzt zu einem Rauschen)
  | 'win'
  | 'lose'; // Ergebnis: Platz 1 bzw. hinten

/** Zustand eines Karts für die Dauergeräusche, pro Bild neu übergeben. */
export interface KartSound {
  /** 0..3, bestimmt die Klangfarbe des Motors (jedes Kart klingt etwas anders). */
  slot: number;
  /** Eigenes Kart: voll und nah; fremde: leiser, entfernungsabhängig. */
  local: boolean;
  /** 0..1.4 (1 = normale Höchstgeschwindigkeit, darüber = Schub). */
  speed: number;
  throttle: boolean;
  boost: boolean;
  /** 0 = kein Drift, 1..3 = Drift mit Mini-Turbo-Stufe (Drift noch ohne Stufe → 0.5). */
  drift: number;
  offroad: boolean;
  air: boolean;
  /** Kurzschluss: Motor stottert. */
  stall: boolean;
  /** Meter bis zur Kamera. */
  distance: number;
  /** -1 (links) .. 1 (rechts). */
  pan: number;
}
