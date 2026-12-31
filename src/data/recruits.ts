/**
 * New people looking for a job. They are made up when they arrive, so anything
 * here can be changed or deleted at any time without touching a save.
 */

import { lasts } from './pace'

export const FIRST_NAMES: readonly string[] = [
  'Alva', 'Bastian', 'Carmen', 'Dario', 'Elif', 'Femi', 'Greta', 'Hugo', 'Imani', 'Jonas', 'Keiko', 'Leandro',
  'Maren', 'Nils', 'Oksana', 'Pavel', 'Rania', 'Soren', 'Talia', 'Umar', 'Vera', 'Wanda', 'Xenia', 'Yusuf',
  'Zofia', 'Aaliyah', 'Abel', 'Adaeze', 'Adrian', 'Agnes', 'Ahmed', 'Aiko', 'Aileen', 'Alba', 'Alessia',
  'Alina', 'Amara', 'Amina', 'Amir', 'Anders', 'Anika', 'Anton', 'Anya', 'Arjun', 'Arlo', 'Asha', 'Astrid',
  'Atticus', 'Aurelio', 'Aylin', 'Azra', 'Beatriz', 'Benno', 'Birgit', 'Bjarne', 'Bola', 'Boris', 'Bram',
  'Brigid', 'Bruna', 'Caleb', 'Camille', 'Caspar', 'Cecilia', 'Chiara', 'Chidi', 'Clara', 'Clement', 'Colette',
  'Conrad', 'Cosima', 'Cyrus', 'Dagny', 'Dalia', 'Damian', 'Danika', 'Darius', 'Delphine', 'Deniz', 'Desmond',
  'Dilan', 'Dimitri', 'Dina', 'Dolores', 'Dorian', 'Edda', 'Edgar', 'Eileen', 'Einar', 'Ekaterina', 'Elias',
  'Elio', 'Eloise', 'Emeka', 'Emil', 'Emre', 'Enzo', 'Esme', 'Esra', 'Eszter', 'Etta', 'Ezra', 'Fabio',
  'Farah', 'Fatima', 'Felix', 'Fergus', 'Fiona', 'Flavio', 'Fleur', 'Florian', 'Franka', 'Freya', 'Frida',
  'Gabor', 'Gaspard', 'Gemma', 'Gideon', 'Gilda', 'Giorgos', 'Gita', 'Goran', 'Grace', 'Gustavo', 'Hana',
  'Hanno', 'Haruki', 'Hassan', 'Hedda', 'Helena', 'Henrik', 'Hiroshi', 'Hyun', 'Ibrahim', 'Ida', 'Idris',
  'Ilaria', 'Ilse', 'Ines', 'Ingrid', 'Iris', 'Isaac', 'Isolde', 'Ivo', 'Izumi', 'Jada', 'Jakub', 'Jamal',
  'Janek', 'Jasper', 'Javier', 'Jelena', 'Jin', 'Joaquin', 'Johanna', 'Josefine', 'Juno', 'Kaia', 'Kamil',
  'Karim', 'Katya', 'Kenji', 'Kerstin', 'Khadija', 'Kian', 'Kofi', 'Kira', 'Klaus', 'Kwame', 'Laila', 'Lars',
  'Laszlo', 'Leila', 'Lena', 'Leonie', 'Levi', 'Liam', 'Lin', 'Linnea', 'Lorenzo', 'Lucia', 'Ludwig', 'Luisa',
  'Mael', 'Magnus', 'Malik', 'Marcel', 'Margot', 'Mariam', 'Marisol', 'Marlon', 'Mateo', 'Mathilda', 'Matteo',
  'Mei', 'Mercy', 'Milan', 'Milena', 'Mina', 'Mirko', 'Moira', 'Moritz', 'Musa', 'Nadia', 'Naomi', 'Nasser',
  'Natalia', 'Nico', 'Nina', 'Noor', 'Noah', 'Nour', 'Octavia', 'Olga', 'Olivia', 'Omar', 'Orla', 'Oscar',
  'Otto', 'Paloma', 'Paola', 'Pascal', 'Penelope', 'Petra', 'Philippa', 'Pia', 'Piotr', 'Priya', 'Quentin',
  'Quinn', 'Rafael', 'Raj', 'Ramona', 'Raquel', 'Reza', 'Rhea', 'Rocco', 'Roman', 'Rosa', 'Ruben', 'Ruth',
  'Ryo', 'Sabine', 'Saskia', 'Salma', 'Samir', 'Sanna', 'Santiago', 'Selma', 'Seo-yeon', 'Sergei', 'Shira',
  'Sibel', 'Sigrid', 'Silas', 'Simone', 'Stellan', 'Sunita', 'Svenja', 'Tamar', 'Tariq', 'Tatiana', 'Tessa',
  'Theo', 'Thabo', 'Tilda', 'Tomasz', 'Tove', 'Tristan', 'Tuva', 'Ugo', 'Ursula', 'Valentin', 'Valeria',
  'Viktor', 'Vincent', 'Viola', 'Vito', 'Wei', 'Wilma', 'Winston', 'Wren', 'Yann', 'Yara', 'Yasmin', 'Yuki',
  'Yvonne', 'Zahra', 'Zane', 'Zeynep', 'Ziad', 'Zora',
]

export const LAST_NAMES: readonly string[] = [
  'Abara', 'Brandt', 'Castell', 'Dufresne', 'Ekholm', 'Falk', 'Grigore', 'Hartwig', 'Ivers', 'Jansky', 'Kowal',
  'Lindqvist', 'Moreau', 'Nakata', 'Okoye', 'Petrov', 'Quist', 'Rahimi', 'Salgado', 'Thorne', 'Ulrich',
  'Varga', 'Whitlock', 'Yilmaz', 'Zeller', 'Abbott', 'Acosta', 'Adeyemi', 'Adler', 'Aguirre', 'Ahlgren',
  'Akande', 'Albrecht', 'Almeida', 'Amsel', 'Andersson', 'Antonov', 'Arslan', 'Asante', 'Ashdown', 'Aydin',
  'Bachmann', 'Balogun', 'Baranov', 'Barros', 'Bauer', 'Beaumont', 'Becker', 'Bellini', 'Benali', 'Bergstrom',
  'Bianchi', 'Bielak', 'Blackwood', 'Boateng', 'Bondarenko', 'Borges', 'Bosch', 'Bouchard', 'Brennan',
  'Brunner', 'Bui', 'Burkhardt', 'Byrne', 'Caldwell', 'Campos', 'Cardoso', 'Carlsen', 'Cassidy', 'Celik',
  'Chandra', 'Chen', 'Chevalier', 'Cho', 'Clairmont', 'Cohen', 'Conti', 'Correia', 'Costa', 'Crane', 'Cruz',
  'Dahl', 'Danso', 'Darwish', 'Delacroix', 'Demir', 'Desai', 'Diallo', 'Dietrich', 'Doyle', 'Drummond',
  'Duarte', 'Dvorak', 'Eberhart', 'Eder', 'Egan', 'Eklund', 'El-Amin', 'Engel', 'Eriksen', 'Esposito',
  'Estrada', 'Farkas', 'Faye', 'Feldman', 'Ferrara', 'Fischer', 'Fitzgerald', 'Fleming', 'Fontaine',
  'Forsberg', 'Franco', 'Friis', 'Fujita', 'Gallo', 'Garcia', 'Gebhardt', 'Georgiou', 'Ghosh', 'Gomez', 'Graf',
  'Greco', 'Gruber', 'Gupta', 'Haddad', 'Hagen', 'Halloran', 'Hamid', 'Hansen', 'Harada', 'Hassan', 'Haugen',
  'Hayashi', 'Heller', 'Herrera', 'Hoang', 'Hofer', 'Holm', 'Horvat', 'Huber', 'Hussain', 'Ibarra', 'Ibsen',
  'Iglesias', 'Ingram', 'Inoue', 'Ionescu', 'Ishikawa', 'Ismail', 'Ivanova', 'Jaeger', 'Jansen', 'Jarvis',
  'Jimenez', 'Joshi', 'Jovanovic', 'Kaplan', 'Kapoor', 'Karlsson', 'Kaya', 'Keller', 'Kendrick', 'Khan',
  'Kimura', 'Kirchner', 'Klein', 'Kobayashi', 'Koch', 'Kovac', 'Kramer', 'Krause', 'Kruger', 'Kumar',
  'Kuznetsov', 'Lambert', 'Landau', 'Lange', 'Larsen', 'Laurent', 'Lavigne', 'Lehmann', 'Lenz', 'Leone',
  'Levy', 'Lim', 'Lombardi', 'Lopez', 'Lund', 'Machado', 'Madsen', 'Mahlangu', 'Malik', 'Mancini', 'Marek',
  'Marin', 'Marquez', 'Martel', 'Mbeki', 'Meier', 'Melnyk', 'Mendes', 'Mensah', 'Meyer', 'Mori', 'Morozov',
  'Mueller', 'Murphy', 'Mwangi', 'Nagy', 'Nair', 'Navarro', 'Ndiaye', 'Neumann', 'Nguyen', 'Nielsen', 'Novak',
  'Nowak', 'Nyberg', 'Obi', 'Ochoa', 'Odell', 'Okafor', 'Olsen', 'Onishi', 'Ortega', 'Osei', 'Osman', 'Ozturk',
  'Pace', 'Palmer', 'Papadakis', 'Park', 'Patel', 'Pereira', 'Pham', 'Pichler', 'Popescu', 'Prescott',
  'Quinlan', 'Quintana', 'Radu', 'Ramos', 'Rao', 'Rasmussen', 'Reyes', 'Ricci', 'Richter', 'Riedel', 'Rios',
  'Romano', 'Rossi', 'Roth', 'Rousseau', 'Ruiz', 'Sadler', 'Saito', 'Santoro', 'Sato', 'Schaefer', 'Schuster',
  'Seidel', 'Sharma', 'Shevchenko', 'Silva', 'Sinclair', 'Singh', 'Sokolov', 'Sommer', 'Soto', 'Steiner',
  'Strand', 'Suzuki', 'Szabo', 'Takeda', 'Tanaka', 'Tavares', 'Tembo', 'Teixeira', 'Thaler', 'Toth', 'Tran',
  'Traore', 'Turner', 'Unger', 'Urban', 'Vaughn', 'Vega', 'Velasco', 'Verhoeven', 'Vidal', 'Vogel', 'Volkov',
  'Voss', 'Wagner', 'Walsh', 'Wang', 'Weber', 'Weiss', 'Wester', 'Winkler', 'Wolff', 'Wu', 'Yamada', 'Yang',
  'Yeboah', 'Zamora', 'Zhang', 'Ziegler', 'Zimmer', 'Zhou',
]

/** How many are looking for a job at once. */
export const RECRUIT_POOL_SIZE = 4
/** Market days until a free place in the pool is filled. */
export const RECRUIT_ARRIVAL_DAYS = 30
/** Market days until someone finds another job, drawn evenly between the two. */
export const RECRUIT_STAY_DAYS = { min: 180, max: 360 } as const

/** Days that somebody waits longer if the HR manager asks them to, by the skill of the manager. */
export const RECRUIT_HOLD_DAYS = { min: lasts('medium', 0.5), max: lasts('medium', 2) } as const
/** How many can be asked to wait at the same time. Each of them takes the place of somebody new. */
export const RECRUIT_HOLDS = 2

/** Skills on arrival, drawn evenly between the two. */
export const RECRUIT_PRIMARY_SKILL = { min: 24, max: 50 } as const
export const RECRUIT_OTHER_SKILL = { min: 10, max: 30 } as const

/**
 * How far the best skill can still grow. The top must stay within what the levels
 * can bring, or the potential would be a promise nobody can keep.
 */
export const RECRUIT_GROWTH = { min: 6, max: 54 } as const
/** Above 1, little room to grow is common and a lot of it is rare. */
export const RECRUIT_GROWTH_RARITY = 1.5

/**
 * The price follows from the skill that everyone can see, so it never gives the
 * potential away. `base` is paid at skill 0, and `perSkill` is added at skill 50.
 */
export const RECRUIT_HIRE_COST = { base: 300, perSkill: 1_800, exponent: 4 } as const
export const RECRUIT_SALARY = { base: 4, perSkill: 13, exponent: 3.5 } as const
