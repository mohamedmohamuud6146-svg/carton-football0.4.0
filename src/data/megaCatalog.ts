import type { PlayerAttributes, PlayerProfile, PlayerSkill, PlayingStyle, Position, Rarity } from '../types/game';

/** Total deterministic player universe size: 50,500 unique players (including classic & modern Legends!) */
export const MEGA_CATALOG_SIZE = 50_500;
export const MEGA_LEGEND_COUNT = 160;
export const MEGA_EPIC_COUNT = 940;
export const MEGA_ELITE_COUNT = 3_900;
// Remaining 45,500 are STANDARD players (so realistic packs feel authentic!)

const MEGA_FIRST_NAMES = [
  'Ahmed', 'Mohamed', 'Youssef', 'Omar', 'Ali', 'Hassan', 'Karim', 'Mahmoud', 'Tarek', 'Mostafa',
  'Ibrahim', 'Rami', 'Walid', 'Samir', 'Nabil', 'Sami', 'Fares', 'Ziad', 'Amr', 'Khaled',
  'Lucas', 'Mateo', 'Gabriel', 'Rafael', 'Tiago', 'Diego', 'Carlos', 'Daniel', 'Marco', 'Luca',
  'Andrea', 'Matteo', 'Lorenzo', 'Federico', 'Alessandro', 'Nicolo', 'Giacomo', 'Davide', 'Simone', 'Enzo',
  'Hugo', 'Theo', 'Leo', 'Jules', 'Antoine', 'Florian', 'Kylian', 'Ousmane', 'Rayan', 'Nolan',
  'Liam', 'Noah', 'Oliver', 'Jack', 'Harry', 'George', 'Mason', 'Ethan', 'James', 'Declan',
  'Cole', 'Bukayo', 'Jude', 'Marcus', 'Phil', 'Kyle', 'Trent', 'Reece', 'Jordan', 'Ben',
  'Lukas', 'Jonas', 'Felix', 'Leon', 'Julian', 'Kai', 'Joshua', 'Nico', 'Leroy', 'Serge',
  'Sven', 'Daan', 'Sem', 'Bram', 'Cody', 'Matthijs', 'Frenkie', 'Xavi', 'Tijjani', 'Denzel',
  'Pedro', 'Pablo', 'Gavi', 'Lamine', 'Ferran', 'Unai', 'Mikel', 'Rodri', 'Isco', 'Alvaro',
  'Joao', 'Diogo', 'Bruno', 'Bernardo', 'Ruben', 'Rafael', 'Vitinha', 'Nuno', 'Goncalo', 'Francisco',
  'Victor', 'Sadio', 'Achraf', 'Hakim', 'Riyad', 'Ismail', 'Kalidou', 'Andre', 'Wilfried', 'Serhou',
  'Takefusa', 'Kaoru', 'Heung-min', 'Min-jae', 'Wataru', 'Daizen', 'Ritsu', 'Lee', 'Takumi', 'Salem',
  'Firas', 'Akram', 'Saud', 'Yasser', 'Abderrazak', 'Sofiane', 'Azzedine', 'Baghdad', 'Yassine', 'Emam',
  'Zizo', 'Afsha', 'Ramadan', 'Hossam', 'Marmoush', 'Treze', 'Kahraba', 'Elneny', 'Sherif', 'Abdelrahman',
  'Julian', 'Lautaro', 'Alexis', 'Rodrigo', 'Paulo', 'Angel', 'Emiliano', 'Nahuel', 'Lisandro', 'Cristian',
  'Vinicius', 'Rodrygo', 'Endrick', 'Richarlison', 'Raphinha', 'Alisson', 'Ederson', 'Marquinhos', 'Eder', 'Casemiro',
  'Federico', 'Darwin', 'Ronald', 'Luis', 'Santiago', 'Christian', 'Giovanni', 'Alphonso', 'Jonathan', 'Erling',
  'Martin', 'Alexander', 'Dejan', 'Viktor', 'Dusan', 'Sergej', 'Luka', 'Josko', 'Dominik', 'Khvicha',
];

const MEGA_LAST_NAMES = [
  'El-Sayed', 'Hassan', 'Mansour', 'Nasser', 'Farouk', 'Fathy', 'Sobhy', 'Hamdy', 'Ashraf', 'Shawky',
  'Adel', 'Gaber', 'Saeed', 'Hegazy', 'Shikabala', 'Meteb', 'Gomaa', 'Barakat', 'Aboutrika', 'Ghaly',
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Almeida', 'Costa', 'Gomes', 'Ribeiro',
  'Martins', 'Araujo', 'Mendes', 'Barbosa', 'Cardoso', 'Pereira', 'Teixeira', 'Fernandes', 'Dias', 'Rocha',
  'Garcia', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Perez', 'Sanchez', 'Ramirez', 'Torres',
  'Flores', 'Rivera', 'Gomez', 'Diaz', 'Cruz', 'Morales', 'Ortiz', 'Gutierrez', 'Ramos', 'Navarro',
  'Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco',
  'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Barbieri', 'Fontana', 'Santoro', 'Moretti', 'Rinaldi',
  'Martin', 'Bernard', 'Thomas', 'Petit', 'Robert', 'Richard', 'Durand', 'Dubois', 'Moreau', 'Laurent',
  'Simon', 'Michel', 'Lefebvre', 'Leroy', 'Roux', 'David', 'Bertrand', 'Morel', 'Fournier', 'Girard',
  'Smith', 'Jones', 'Williams', 'Brown', 'Taylor', 'Davies', 'Wilson', 'Evans', 'Roberts', 'Walker',
  'Wright', 'Robinson', 'Thompson', 'White', 'Hughes', 'Edwards', 'Green', 'Hall', 'Wood', 'Harris',
  'Muller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann',
  'Schafer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun',
  'De Jong', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Meijer', 'De Boer', 'Mulder', 'De Groot', 'Bos',
  'Hakimi', 'Ziyech', 'Bounou', 'Ounahi', 'En-Nesyri', 'Mahrez', 'Bennacer', 'Slimani', 'Brahimi', 'Sane',
  'Mane', 'Koulibaly', 'Osimhen', 'Lookman', 'Ndidi', 'Onana', 'Zambo', 'Kessie', 'Kudus', 'Partey',
  'Kubo', 'Mitoma', 'Son', 'Kim', 'Endo', 'Doan', 'Furuhashi', 'Kamada', 'Al-Dawsari', 'Al-Brikan',
  'Alvarez', 'Mac Allister', 'Paredes', 'De Paul', 'Dybala', 'Romero', 'Lozano', 'Pulisic', 'Reyna', 'McKennie',
  'Isak', 'Kulusevski', 'Gyokeres', 'Vlahovic', 'Kovacic', 'Gvardiol', 'Szoboszlai', 'Kvaratskhelia', 'Bare', 'Chiesa',
];

const MEGA_CLUBS = [
  'Real Madrid', 'FC Barcelona', 'Manchester City', 'Arsenal', 'Liverpool', 'Chelsea', 'Manchester United',
  'Bayern Munich', 'Borussia Dortmund', 'PSG', 'Inter Milan', 'AC Milan', 'Juventus', 'Napoli', 'AS Roma',
  'Atletico Madrid', 'Sevilla', 'Bayer Leverkusen', 'RB Leipzig', 'Tottenham', 'Aston Villa', 'Newcastle',
  'Al Ahly', 'Zamalek', 'Pyramids FC', 'Al Hilal', 'Al Nassr', 'Al Ittihad', 'Al Ahli SFC', 'Wydad AC',
  'Raja Casablanca', 'Esperance', 'Mamelodi Sundowns', 'Flamengo', 'Palmeiras', 'River Plate', 'Boca Juniors',
  'Santos', 'Benfica', 'Porto', 'Sporting CP', 'Ajax', 'PSV', 'Feyenoord', 'Marseille', 'Lyon', 'Monaco',
  'Lazio', 'Atalanta', 'Fiorentina', 'Galatasaray', 'Fenerbahce', 'Besiktas', 'Celtic', 'Rangers', 'Inter Miami',
];

const LEGEND_BASE_NAMES: ReadonlyArray<{ name: string; pos: Position; ovr: number; club: string; skills: PlayerSkill[]; foot: 'R' | 'L'; heightCm: number }> = [
  { name: 'Pelé', pos: 'ST', ovr: 99, club: 'Santos Icons', skills: ['DOUBLE_TOUCH', 'MARSEILLE_TURN', 'CHIP_SHOT', 'FIRST_TIME_SHOT', 'RISING_SHOT'], foot: 'R', heightCm: 173 },
  { name: 'Diego Maradona', pos: 'CAM', ovr: 98, club: 'Napoli Icons', skills: ['DOUBLE_TOUCH', 'MARSEILLE_TURN', 'THROUGH_PASSING', 'OUTSIDE_CURLER', 'CHIP_SHOT'], foot: 'L', heightCm: 165 },
  { name: 'Ronaldo Nazário', pos: 'ST', ovr: 97, club: 'Brazil Icons', skills: ['STEP_OVER', 'DOUBLE_TOUCH', 'FIRST_TIME_SHOT', 'RISING_SHOT', 'DIPPING_SHOT'], foot: 'R', heightCm: 183 },
  { name: 'Johan Cruyff', pos: 'CAM', ovr: 97, club: 'Ajax Icons', skills: ['MARSEILLE_TURN', 'DOUBLE_TOUCH', 'ONE_TOUCH_PASS', 'THROUGH_PASSING', 'OUTSIDE_CURLER'], foot: 'R', heightCm: 180 },
  { name: 'Zinedine Zidane', pos: 'CAM', ovr: 96, club: 'Madrid Icons', skills: ['MARSEILLE_TURN', 'THROUGH_PASSING', 'ONE_TOUCH_PASS', 'WEIGHTED_PASS', 'FIRST_TIME_SHOT'], foot: 'R', heightCm: 185 },
  { name: 'Ronaldinho', pos: 'LW', ovr: 96, club: 'Barça Icons', skills: ['STEP_OVER', 'DOUBLE_TOUCH', 'OUTSIDE_CURLER', 'CHIP_SHOT', 'MARSEILLE_TURN'], foot: 'R', heightCm: 181 },
  { name: 'Paolo Maldini', pos: 'CB', ovr: 96, club: 'Milan Icons', skills: ['INTERCEPTION', 'SLIDING_TACKLE', 'AERIAL_SUPERIORITY', 'WEIGHTED_PASS'], foot: 'L', heightCm: 186 },
  { name: 'Lev Yashin', pos: 'GK', ovr: 96, club: 'Dynamo Icons', skills: ['GK_REFLEXES', 'GK_1V1_SAVER', 'LONG_THROW'], foot: 'R', heightCm: 189 },
  { name: 'Franz Beckenbauer', pos: 'CB', ovr: 96, club: 'Bayern Icons', skills: ['INTERCEPTION', 'WEIGHTED_PASS', 'ONE_TOUCH_PASS', 'LONG_RANGE_SHOT'], foot: 'R', heightCm: 181 },
  { name: 'Roberto Carlos', pos: 'LB', ovr: 95, club: 'Madrid Icons', skills: ['OUTSIDE_CURLER', 'LONG_RANGE_SHOT', 'RISING_SHOT', 'PINPOINT_CROSS'], foot: 'L', heightCm: 168 },
  { name: 'Thierry Henry', pos: 'ST', ovr: 95, club: 'Arsenal Icons', skills: ['DOUBLE_TOUCH', 'CHIP_SHOT', 'OUTSIDE_CURLER', 'FIRST_TIME_SHOT'], foot: 'R', heightCm: 188 },
  { name: 'Marco van Basten', pos: 'ST', ovr: 95, club: 'Milan Icons', skills: ['FIRST_TIME_SHOT', 'AERIAL_SUPERIORITY', 'RISING_SHOT', 'DIPPING_SHOT'], foot: 'R', heightCm: 188 },
  { name: 'Ruud Gullit', pos: 'CAM', ovr: 95, club: 'Milan Icons', skills: ['AERIAL_SUPERIORITY', 'LONG_RANGE_SHOT', 'THROUGH_PASSING', 'INTERCEPTION'], foot: 'R', heightCm: 191 },
  { name: 'Alfredo Di Stéfano', pos: 'ST', ovr: 96, club: 'Madrid Icons', skills: ['ONE_TOUCH_PASS', 'LONG_RANGE_SHOT', 'FIRST_TIME_SHOT', 'INTERCEPTION'], foot: 'R', heightCm: 178 },
  { name: 'Ferenc Puskás', pos: 'ST', ovr: 95, club: 'Honvéd Icons', skills: ['LONG_RANGE_SHOT', 'FIRST_TIME_SHOT', 'RISING_SHOT', 'DRAG_BACK'], foot: 'L', heightCm: 172 },
  { name: 'Mohamed Aboutrika', pos: 'CAM', ovr: 94, club: 'Al Ahly Icons', skills: ['THROUGH_PASSING', 'ONE_TOUCH_PASS', 'OUTSIDE_CURLER', 'CHIP_SHOT'], foot: 'R', heightCm: 183 },
  { name: 'Hossam Hassan', pos: 'ST', ovr: 92, club: 'Egypt Icons', skills: ['AERIAL_SUPERIORITY', 'FIRST_TIME_SHOT', 'RISING_SHOT'], foot: 'R', heightCm: 178 },
  { name: 'Hazem Emam', pos: 'CAM', ovr: 91, club: 'Zamalek Icons', skills: ['DOUBLE_TOUCH', 'STEP_OVER', 'THROUGH_PASSING', 'OUTSIDE_CURLER'], foot: 'R', heightCm: 176 },
  { name: 'Essam El-Hadary', pos: 'GK', ovr: 92, club: 'Egypt Icons', skills: ['GK_REFLEXES', 'GK_1V1_SAVER', 'LONG_THROW'], foot: 'R', heightCm: 188 },
  { name: 'Andrés Iniesta', pos: 'CM', ovr: 94, club: 'Barça Icons', skills: ['DOUBLE_TOUCH', 'ONE_TOUCH_PASS', 'THROUGH_PASSING', 'WEIGHTED_PASS'], foot: 'R', heightCm: 171 },
  { name: 'Xavi Hernández', pos: 'CM', ovr: 94, club: 'Barça Icons', skills: ['ONE_TOUCH_PASS', 'THROUGH_PASSING', 'WEIGHTED_PASS', 'MARSEILLE_TURN'], foot: 'R', heightCm: 170 },
  { name: 'Andrea Pirlo', pos: 'CDM', ovr: 94, club: 'Juventus Icons', skills: ['WEIGHTED_PASS', 'THROUGH_PASSING', 'OUTSIDE_CURLER', 'DIPPING_SHOT'], foot: 'R', heightCm: 177 },
  { name: 'Kaká', pos: 'CAM', ovr: 94, club: 'Milan Icons', skills: ['DOUBLE_TOUCH', 'LONG_RANGE_SHOT', 'THROUGH_PASSING', 'FIRST_TIME_SHOT'], foot: 'R', heightCm: 186 },
  { name: 'Rivaldo', pos: 'CAM', ovr: 94, club: 'Barça Icons', skills: ['OUTSIDE_CURLER', 'RISING_SHOT', 'DIPPING_SHOT', 'STEP_OVER'], foot: 'L', heightCm: 186 },
  { name: 'Luís Figo', pos: 'RW', ovr: 93, club: 'Madrid Icons', skills: ['STEP_OVER', 'PINPOINT_CROSS', 'OUTSIDE_CURLER', 'DRAG_BACK'], foot: 'R', heightCm: 180 },
  { name: 'Francesco Totti', pos: 'CAM', ovr: 93, club: 'Roma Icons', skills: ['CHIP_SHOT', 'ONE_TOUCH_PASS', 'THROUGH_PASSING', 'LONG_RANGE_SHOT'], foot: 'R', heightCm: 180 },
  { name: 'Alessandro Del Piero', pos: 'ST', ovr: 93, club: 'Juventus Icons', skills: ['OUTSIDE_CURLER', 'CHIP_SHOT', 'DIPPING_SHOT', 'DOUBLE_TOUCH'], foot: 'R', heightCm: 174 },
  { name: 'Roberto Baggio', pos: 'CAM', ovr: 94, club: 'Italy Icons', skills: ['DOUBLE_TOUCH', 'MARSEILLE_TURN', 'CHIP_SHOT', 'OUTSIDE_CURLER'], foot: 'R', heightCm: 174 },
  { name: 'Dennis Bergkamp', pos: 'ST', ovr: 93, club: 'Arsenal Icons', skills: ['FIRST_TIME_SHOT', 'ONE_TOUCH_PASS', 'CHIP_SHOT', 'DRAG_BACK'], foot: 'R', heightCm: 183 },
  { name: 'Gabriel Batistuta', pos: 'ST', ovr: 93, club: 'Fiorentina Icons', skills: ['RISING_SHOT', 'LONG_RANGE_SHOT', 'FIRST_TIME_SHOT', 'AERIAL_SUPERIORITY'], foot: 'R', heightCm: 185 },
  { name: 'Didier Drogba', pos: 'ST', ovr: 93, club: 'Chelsea Icons', skills: ['AERIAL_SUPERIORITY', 'RISING_SHOT', 'FIRST_TIME_SHOT'], foot: 'R', heightCm: 189 },
  { name: 'Samuel Eto’o', pos: 'ST', ovr: 93, club: 'Barça Icons', skills: ['FIRST_TIME_SHOT', 'DOUBLE_TOUCH', 'CHIP_SHOT'], foot: 'R', heightCm: 179 },
  { name: 'Gianluigi Buffon', pos: 'GK', ovr: 94, club: 'Juventus Icons', skills: ['GK_REFLEXES', 'GK_1V1_SAVER', 'LONG_THROW'], foot: 'R', heightCm: 192 },
  { name: 'Iker Casillas', pos: 'GK', ovr: 93, club: 'Madrid Icons', skills: ['GK_REFLEXES', 'GK_1V1_SAVER'], foot: 'L', heightCm: 182 },
  { name: 'Oliver Kahn', pos: 'GK', ovr: 94, club: 'Bayern Icons', skills: ['GK_REFLEXES', 'GK_1V1_SAVER', 'LONG_THROW'], foot: 'R', heightCm: 188 },
  { name: 'Cafu', pos: 'RB', ovr: 93, club: 'Milan Icons', skills: ['PINPOINT_CROSS', 'INTERCEPTION', 'WEIGHTED_PASS', 'STEP_OVER'], foot: 'R', heightCm: 176 },
  { name: 'Alessandro Nesta', pos: 'CB', ovr: 93, club: 'Milan Icons', skills: ['SLIDING_TACKLE', 'INTERCEPTION', 'AERIAL_SUPERIORITY'], foot: 'R', heightCm: 187 },
  { name: 'Fabio Cannavaro', pos: 'CB', ovr: 93, club: 'Italy Icons', skills: ['INTERCEPTION', 'SLIDING_TACKLE', 'AERIAL_SUPERIORITY'], foot: 'R', heightCm: 176 },
  { name: 'Carles Puyol', pos: 'CB', ovr: 92, club: 'Barça Icons', skills: ['SLIDING_TACKLE', 'INTERCEPTION', 'AERIAL_SUPERIORITY'], foot: 'R', heightCm: 178 },
  { name: 'Steven Gerrard', pos: 'CM', ovr: 93, club: 'Liverpool Icons', skills: ['LONG_RANGE_SHOT', 'RISING_SHOT', 'WEIGHTED_PASS', 'INTERCEPTION'], foot: 'R', heightCm: 183 },
  { name: 'Frank Lampard', pos: 'CM', ovr: 92, club: 'Chelsea Icons', skills: ['LONG_RANGE_SHOT', 'FIRST_TIME_SHOT', 'WEIGHTED_PASS'], foot: 'R', heightCm: 184 },
  { name: 'Paul Scholes', pos: 'CM', ovr: 92, club: 'Man Utd Icons', skills: ['WEIGHTED_PASS', 'LONG_RANGE_SHOT', 'ONE_TOUCH_PASS'], foot: 'R', heightCm: 168 },
  { name: 'Patrick Vieira', pos: 'CDM', ovr: 93, club: 'Arsenal Icons', skills: ['INTERCEPTION', 'SLIDING_TACKLE', 'WEIGHTED_PASS', 'AERIAL_SUPERIORITY'], foot: 'R', heightCm: 192 },
  { name: 'Lothar Matthäus', pos: 'CDM', ovr: 94, club: 'Bayern Icons', skills: ['LONG_RANGE_SHOT', 'INTERCEPTION', 'WEIGHTED_PASS', 'SLIDING_TACKLE'], foot: 'R', heightCm: 174 },
  { name: 'Clarence Seedorf', pos: 'CM', ovr: 92, club: 'Milan Icons', skills: ['LONG_RANGE_SHOT', 'OUTSIDE_CURLER', 'DOUBLE_TOUCH', 'INTERCEPTION'], foot: 'R', heightCm: 176 },
  { name: 'Zlatan Ibrahimović', pos: 'ST', ovr: 93, club: 'Sweden Icons', skills: ['FIRST_TIME_SHOT', 'AERIAL_SUPERIORITY', 'DIPPING_SHOT', 'LONG_RANGE_SHOT'], foot: 'R', heightCm: 195 },
  { name: 'Gareth Bale', pos: 'RW', ovr: 92, club: 'Madrid Icons', skills: ['LONG_RANGE_SHOT', 'RISING_SHOT', 'PINPOINT_CROSS', 'STEP_OVER'], foot: 'L', heightCm: 185 },
  { name: 'Arjen Robben', pos: 'RW', ovr: 92, club: 'Bayern Icons', skills: ['OUTSIDE_CURLER', 'DOUBLE_TOUCH', 'DIPPING_SHOT', 'STEP_OVER'], foot: 'L', heightCm: 180 },
  { name: 'Franck Ribéry', pos: 'LW', ovr: 92, club: 'Bayern Icons', skills: ['DOUBLE_TOUCH', 'MARSEILLE_TURN', 'PINPOINT_CROSS', 'STEP_OVER'], foot: 'R', heightCm: 170 },
  { name: 'Wayne Rooney', pos: 'ST', ovr: 92, club: 'Man Utd Icons', skills: ['LONG_RANGE_SHOT', 'RISING_SHOT', 'FIRST_TIME_SHOT', 'DIPPING_SHOT'], foot: 'R', heightCm: 176 },
];

const ALL_POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
const SKIN_PALETTE = ['#f5d5bb', '#e7c3a4', '#d9ad87', '#c68f63', '#a66f46', '#8d5b3e', '#5e3c28'];
const HAIR_PALETTE = ['#110d0a', '#1c1511', '#2f2218', '#523b26', '#7a5d3e', '#b5925b', '#d4b47c'];
const HAIR_STYLES: Array<'short' | 'fade' | 'curly' | 'buzz' | 'swept'> = ['short', 'fade', 'curly', 'buzz', 'swept'];
const BOOT_PALETTE = ['#f8fafc', '#111827', '#ef4444', '#0ea5e9', '#f59e0b', '#10b981', '#eab308', '#ec4899'];

const ATTACK_SKILLS: PlayerSkill[] = [
  'DOUBLE_TOUCH', 'STEP_OVER', 'MARSEILLE_TURN', 'DRAG_BACK', 'FIRST_TIME_SHOT',
  'RISING_SHOT', 'DIPPING_SHOT', 'CHIP_SHOT', 'OUTSIDE_CURLER', 'LONG_RANGE_SHOT',
];
const MID_SKILLS: PlayerSkill[] = [
  'ONE_TOUCH_PASS', 'THROUGH_PASSING', 'WEIGHTED_PASS', 'MARSEILLE_TURN', 'DOUBLE_TOUCH',
  'DRAG_BACK', 'OUTSIDE_CURLER', 'LONG_RANGE_SHOT', 'INTERCEPTION',
];
const WING_SKILLS: PlayerSkill[] = [
  'STEP_OVER', 'DOUBLE_TOUCH', 'PINPOINT_CROSS', 'OUTSIDE_CURLER', 'MARSEILLE_TURN', 'DRAG_BACK',
];
const DEF_SKILLS: PlayerSkill[] = [
  'INTERCEPTION', 'SLIDING_TACKLE', 'AERIAL_SUPERIORITY', 'WEIGHTED_PASS', 'LONG_THROW', 'DRAG_BACK',
];
const GK_SKILLS: PlayerSkill[] = ['GK_REFLEXES', 'GK_1V1_SAVER', 'LONG_THROW'];

const _megaCache = new Map<number, PlayerProfile>();
const MEGA_CACHE_MAX = 400;

function hashInt(n: number): number {
  let x = (n + 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

export function getMegaRarityByIndex(index: number): Rarity {
  if (index < MEGA_LEGEND_COUNT) return 'LEGEND';
  if (index < MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT) return 'EPIC';
  if (index < MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT + MEGA_ELITE_COUNT) return 'ELITE';
  return 'STANDARD';
}

function getStyleForPos(pos: Position, h: number): PlayingStyle {
  if (pos === 'GK') return h % 2 === 0 ? 'OFFENSIVE_GK' : 'DEFENSIVE_GK';
  if (pos === 'CB') return h % 2 === 0 ? 'BUILD_UP' : 'DESTROYER';
  if (pos === 'LB' || pos === 'RB') return 'OFFENSIVE_FB';
  if (pos === 'CDM') return 'ANCHOR_MAN';
  if (pos === 'CM') return h % 2 === 0 ? 'BOX_TO_BOX' : 'PLAYMAKER';
  if (pos === 'CAM') return h % 2 === 0 ? 'HOLE_PLAYER' : 'PLAYMAKER';
  if (pos === 'LW' || pos === 'RW') return 'PROLIFIC_WINGER';
  return h % 3 === 0 ? 'TARGET_MAN' : h % 3 === 1 ? 'FOX_IN_BOX' : 'GOAL_POACHER';
}

function pickGuaranteedSkills(pos: Position, rarity: Rarity, h: number): PlayerSkill[] {
  const pool =
    pos === 'GK'
      ? GK_SKILLS
      : pos === 'CB' || pos === 'LB' || pos === 'RB'
      ? DEF_SKILLS
      : pos === 'LW' || pos === 'RW'
      ? WING_SKILLS
      : pos === 'CDM' || pos === 'CM' || pos === 'CAM'
      ? MID_SKILLS
      : ATTACK_SKILLS;
  const count = rarity === 'LEGEND' ? 4 : rarity === 'EPIC' ? 3 : rarity === 'ELITE' ? 2 : 1 + (h % 2);
  const chosen: PlayerSkill[] = [];
  for (let i = 0; i < count; i++) {
    const pick = pool[(h + i * 3 + (h >>> 5)) % pool.length];
    if (!chosen.includes(pick)) chosen.push(pick);
  }
  return chosen.length > 0 ? chosen : [pool[0]];
}

/** Deterministically materialize ANY of the 50,500 players in O(1) time with zero RAM bloat */
export function getMegaPlayerByIndex(rawIndex: number): PlayerProfile {
  const index = Math.max(0, Math.min(MEGA_CATALOG_SIZE - 1, Math.floor(rawIndex)));
  const cached = _megaCache.get(index);
  if (cached) return cached;

  const h = hashInt(index * 7919 + 1337);
  const h2 = hashInt(index * 104729 + 97);
  const rarity = getMegaRarityByIndex(index);

  let name: string;
  let position: Position;
  let ovr: number;
  let club: string;
  let skills: PlayerSkill[];
  let preferredFoot: 'R' | 'L';
  let heightCm: number;

  if (index < LEGEND_BASE_NAMES.length) {
    const base = LEGEND_BASE_NAMES[index];
    name = base.name;
    position = base.pos;
    ovr = base.ovr;
    club = base.club;
    skills = base.skills;
    preferredFoot = base.foot;
    heightCm = base.heightCm;
  } else {
    const fn = MEGA_FIRST_NAMES[h % MEGA_FIRST_NAMES.length];
    const ln = MEGA_LAST_NAMES[(h >>> 7) % MEGA_LAST_NAMES.length];
    // For legend overflow slots (50..159), label as Classic Era Legends with distinct names!
    name = index < MEGA_LEGEND_COUNT ? `${fn} ${ln} ★` : `${fn} ${ln}`;
    position = ALL_POSITIONS[(h2 >>> 2) % ALL_POSITIONS.length];
    club = index < MEGA_LEGEND_COUNT ? 'World Legends XI' : MEGA_CLUBS[(h2 >>> 6) % MEGA_CLUBS.length];
    if (rarity === 'LEGEND') ovr = 90 + (h % 6); // 90..95
    else if (rarity === 'EPIC') ovr = 85 + (h % 5); // 85..89
    else if (rarity === 'ELITE') ovr = 79 + (h % 6); // 79..84
    else ovr = 62 + (h % 17); // 62..78 realistic base pool!
    skills = pickGuaranteedSkills(position, rarity, h2);
    preferredFoot = (h2 & 3) === 0 ? 'L' : 'R';
    heightCm = position === 'GK' ? 186 + (h % 12) : position === 'CB' ? 182 + (h % 12) : 168 + (h % 20);
  }

  const isGK = position === 'GK';
  const isDef = position === 'CB' || position === 'LB' || position === 'RB';
  const isAtt = position === 'ST' || position === 'LW' || position === 'RW';
  const clampAttr = (v: number) => Math.max(42, Math.min(99, Math.round(v)));

  const attrs: PlayerAttributes = {
    pac: clampAttr(ovr + (isAtt ? 5 : isGK ? -24 : isDef ? -3 : 1) + ((h % 9) - 4)),
    acc: clampAttr(ovr + (isAtt ? 5 : isGK ? -23 : isDef ? -4 : 2) + (((h >>> 3) % 9) - 4)),
    sho: clampAttr(ovr + (isAtt ? 5 : isGK ? -34 : isDef ? -16 : -3) + (((h >>> 5) % 9) - 4)),
    pas: clampAttr(ovr + (isGK ? -10 : isDef ? -6 : isAtt ? -3 : 5) + (((h >>> 7) % 9) - 4)),
    dri: clampAttr(ovr + (isAtt ? 4 : isGK ? -28 : isDef ? -10 : 4) + (((h >>> 9) % 9) - 4)),
    def: clampAttr(ovr + (isDef ? 6 : isGK ? 4 : isAtt ? -28 : -4) + (((h >>> 11) % 9) - 4)),
    phy: clampAttr(ovr + (isDef ? 5 : isGK ? 2 : isAtt ? -2 : 0) + (((h >>> 13) % 9) - 4)),
    sta: clampAttr(ovr + (isGK ? -6 : 2) + (((h >>> 15) % 9) - 4)),
    cur: clampAttr(ovr + (isAtt ? 3 : isGK ? -24 : isDef ? -8 : 2) + (((h >>> 17) % 9) - 4)),
    pos: clampAttr(ovr + (isGK ? 5 : 2) + (((h >>> 19) % 7) - 3)),
  };

  const parts = name.replace('★', '').trim().split(' ');
  const shirtName = parts[parts.length - 1].slice(0, 10).toUpperCase();

  const player: PlayerProfile = {
    id: `mega_${index}`,
    name,
    nameAr: name,
    shirtName,
    number: isGK ? 1 : 2 + ((h2 >>> 10) % 97),
    position,
    ovr,
    rarity,
    style: getStyleForPos(position, h2),
    preferredFoot,
    heightCm,
    skinTone: SKIN_PALETTE[h % SKIN_PALETTE.length],
    hairColor: HAIR_PALETTE[(h >>> 4) % HAIR_PALETTE.length],
    hairStyle: HAIR_STYLES[(h >>> 8) % HAIR_STYLES.length],
    bootColor: BOOT_PALETTE[(h2 >>> 14) % BOOT_PALETTE.length],
    club,
    attrs,
    skills,
    level: 1,
  };

  if (_megaCache.size >= MEGA_CACHE_MAX) {
    const oldestKey = _megaCache.keys().next().value;
    if (oldestKey !== undefined) _megaCache.delete(oldestKey);
  }
  _megaCache.set(index, player);
  return player;
}

export function getMegaPlayerById(id: string): PlayerProfile | null {
  if (!id.startsWith('mega_')) return null;
  const idx = Number(id.slice(5));
  if (!Number.isInteger(idx) || idx < 0 || idx >= MEGA_CATALOG_SIZE) return null;
  return getMegaPlayerByIndex(idx);
}

/** Pick a random player uniformly across the full 50,500+ database for the given rarity tier */
export function pickRandomMegaPlayerByRarity(rarity: Rarity): PlayerProfile {
  if (rarity === 'LEGEND') {
    const idx = Math.floor(Math.random() * MEGA_LEGEND_COUNT);
    return getMegaPlayerByIndex(idx);
  }
  if (rarity === 'EPIC') {
    const idx = MEGA_LEGEND_COUNT + Math.floor(Math.random() * MEGA_EPIC_COUNT);
    return getMegaPlayerByIndex(idx);
  }
  if (rarity === 'ELITE') {
    const idx = MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT + Math.floor(Math.random() * MEGA_ELITE_COUNT);
    return getMegaPlayerByIndex(idx);
  }
  const stdStart = MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT + MEGA_ELITE_COUNT;
  const stdCount = MEGA_CATALOG_SIZE - stdStart;
  const idx = stdStart + Math.floor(Math.random() * stdCount);
  return getMegaPlayerByIndex(idx);
}

export interface MegaQueryOptions {
  search?: string;
  posGroup?: 'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD';
  rarity?: 'ALL' | Rarity;
  page: number;
  pageSize: number;
}

export interface MegaQueryResult {
  items: PlayerProfile[];
  totalMatched: number;
  page: number;
  pageSize: number;
  totalCatalog: number;
}

function matchesPosGroup(pos: Position, group: 'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD'): boolean {
  if (group === 'ALL') return true;
  if (group === 'GK') return pos === 'GK';
  if (group === 'DEF') return pos === 'CB' || pos === 'LB' || pos === 'RB';
  if (group === 'MID') return pos === 'CDM' || pos === 'CM' || pos === 'CAM';
  return pos === 'LW' || pos === 'RW' || pos === 'ST';
}

/** Instant paginated query across all 50,500 players (caps search scan window so UI stays 60fps!) */
export function queryMegaCatalog(opts: MegaQueryOptions): MegaQueryResult {
  const q = (opts.search ?? '').trim().toLowerCase();
  const posGroup = opts.posGroup ?? 'ALL';
  const rarity = opts.rarity ?? 'ALL';
  const pageSize = Math.max(8, Math.min(48, opts.pageSize));
  const page = Math.max(1, opts.page);

  let start = 0;
  let end = MEGA_CATALOG_SIZE;
  if (rarity === 'LEGEND') {
    start = 0;
    end = MEGA_LEGEND_COUNT;
  } else if (rarity === 'EPIC') {
    start = MEGA_LEGEND_COUNT;
    end = MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT;
  } else if (rarity === 'ELITE') {
    start = MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT;
    end = MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT + MEGA_ELITE_COUNT;
  } else if (rarity === 'STANDARD') {
    start = MEGA_LEGEND_COUNT + MEGA_EPIC_COUNT + MEGA_ELITE_COUNT;
    end = MEGA_CATALOG_SIZE;
  }

  // Fast O(pageSize) path when browsing with no text/position filter!
  if (!q && posGroup === 'ALL') {
    const totalMatched = end - start;
    const offset = (page - 1) * pageSize;
    const items: PlayerProfile[] = [];
    for (let i = 0; i < pageSize && start + offset + i < end; i++) {
      items.push(getMegaPlayerByIndex(start + offset + i));
    }
    return { items, totalMatched, page, pageSize, totalCatalog: MEGA_CATALOG_SIZE };
  }

  // Filtered scan across legends + representative window (up to 6,000 scanned fast for instant 60fps search)
  const skip = (page - 1) * pageSize;
  const items: PlayerProfile[] = [];
  let matched = 0;
  const maxScan = q ? Math.min(end, start + 12_000) : Math.min(end, start + 6_000);
  for (let idx = start; idx < maxScan; idx++) {
    const p = getMegaPlayerByIndex(idx);
    if (!matchesPosGroup(p.position, posGroup)) continue;
    if (q) {
      const hay = `${p.name} ${p.club} ${p.position} ${p.id}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    if (matched >= skip && items.length < pageSize) {
      items.push(p);
    }
    matched++;
  }
  return { items, totalMatched: matched, page, pageSize, totalCatalog: MEGA_CATALOG_SIZE };
}
