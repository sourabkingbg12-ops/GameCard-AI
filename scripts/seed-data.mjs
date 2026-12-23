// One-off seed. Writes site/data/{gpus,cpus,games}.json.
// Scores are APPROXIMATE relative performance indexes (PassMark-style G3D / gaming-weighted CPU index).
// The daily updater adds new games from Steam; new components come from site/data/components.extra.json
// or the optional COMPONENT_FEED_URL feed (see README).
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const out = (f, d) => writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../site/data', f), JSON.stringify(d, null, 1));

// [id, name, score, vramGB, year]
const G = [
['rtx-5090','GeForce RTX 5090',46000,32,2025],['rtx-5080','GeForce RTX 5080',36500,16,2025],['rtx-5070-ti','GeForce RTX 5070 Ti',33000,16,2025],['rtx-5070','GeForce RTX 5070',28500,12,2025],['rtx-5060-ti','GeForce RTX 5060 Ti',22800,16,2025],['rtx-5060','GeForce RTX 5060',20000,8,2025],
['rtx-4090','GeForce RTX 4090',38800,24,2022],['rtx-4080-super','GeForce RTX 4080 SUPER',34300,16,2024],['rtx-4080','GeForce RTX 4080',34700,16,2022],['rtx-4070-ti-super','GeForce RTX 4070 Ti SUPER',31500,16,2024],['rtx-4070-ti','GeForce RTX 4070 Ti',29500,12,2023],['rtx-4070-super','GeForce RTX 4070 SUPER',28300,12,2024],['rtx-4070','GeForce RTX 4070',26900,12,2023],['rtx-4060-ti','GeForce RTX 4060 Ti',22600,8,2023],['rtx-4060','GeForce RTX 4060',19500,8,2023],
['rtx-3090-ti','GeForce RTX 3090 Ti',27000,24,2022],['rtx-3090','GeForce RTX 3090',26200,24,2020],['rtx-3080-ti','GeForce RTX 3080 Ti',26000,12,2021],['rtx-3080','GeForce RTX 3080',25000,10,2020],['rtx-3070-ti','GeForce RTX 3070 Ti',23300,8,2021],['rtx-3070','GeForce RTX 3070',22000,8,2020],['rtx-3060-ti','GeForce RTX 3060 Ti',20300,8,2020],['rtx-3060','GeForce RTX 3060',17000,12,2021],['rtx-3050','GeForce RTX 3050',12800,8,2022],
['rtx-2080-ti','GeForce RTX 2080 Ti',21500,11,2018],['rtx-2080-super','GeForce RTX 2080 SUPER',18500,8,2019],['rtx-2080','GeForce RTX 2080',17500,8,2018],['rtx-2070-super','GeForce RTX 2070 SUPER',16500,8,2019],['rtx-2070','GeForce RTX 2070',15000,8,2018],['rtx-2060-super','GeForce RTX 2060 SUPER',14000,8,2019],['rtx-2060','GeForce RTX 2060',12500,6,2019],
['gtx-1660-ti','GeForce GTX 1660 Ti',11700,6,2019],['gtx-1660-super','GeForce GTX 1660 SUPER',11600,6,2019],['gtx-1660','GeForce GTX 1660',10500,6,2019],['gtx-1650','GeForce GTX 1650',7900,4,2019],
['gtx-1080-ti','GeForce GTX 1080 Ti',18600,11,2017],['gtx-1080','GeForce GTX 1080',15000,8,2016],['gtx-1070-ti','GeForce GTX 1070 Ti',13900,8,2017],['gtx-1070','GeForce GTX 1070',12500,8,2016],['gtx-1060','GeForce GTX 1060 6GB',9900,6,2016],['gtx-1050-ti','GeForce GTX 1050 Ti',6300,4,2016],['gtx-1050','GeForce GTX 1050',5000,2,2016],
['gtx-980-ti','GeForce GTX 980 Ti',11500,6,2015],['gtx-980','GeForce GTX 980',9500,4,2014],['gtx-970','GeForce GTX 970',8800,4,2014],['gtx-960','GeForce GTX 960',5400,2,2015],['gtx-780','GeForce GTX 780',6500,3,2013],['gtx-770','GeForce GTX 770',5000,2,2013],['gtx-760','GeForce GTX 760',4300,2,2013],['gtx-750-ti','GeForce GTX 750 Ti',3800,2,2014],['gt-1030','GeForce GT 1030',2300,2,2017],
['rx-9070-xt','Radeon RX 9070 XT',32500,16,2025],['rx-9070','Radeon RX 9070',28500,16,2025],['rx-9060-xt','Radeon RX 9060 XT',22000,16,2025],
['rx-7900-xtx','Radeon RX 7900 XTX',31000,24,2022],['rx-7900-xt','Radeon RX 7900 XT',28500,20,2022],['rx-7900-gre','Radeon RX 7900 GRE',25500,16,2023],['rx-7800-xt','Radeon RX 7800 XT',25000,16,2023],['rx-7700-xt','Radeon RX 7700 XT',22500,12,2023],['rx-7600-xt','Radeon RX 7600 XT',17500,16,2024],['rx-7600','Radeon RX 7600',16500,8,2023],
['rx-6950-xt','Radeon RX 6950 XT',24500,16,2022],['rx-6900-xt','Radeon RX 6900 XT',23700,16,2020],['rx-6800-xt','Radeon RX 6800 XT',23000,16,2020],['rx-6800','Radeon RX 6800',21000,16,2020],['rx-6750-xt','Radeon RX 6750 XT',19000,12,2022],['rx-6700-xt','Radeon RX 6700 XT',17600,12,2021],['rx-6650-xt','Radeon RX 6650 XT',15000,8,2022],['rx-6600-xt','Radeon RX 6600 XT',14400,8,2021],['rx-6600','Radeon RX 6600',12800,8,2021],['rx-6500-xt','Radeon RX 6500 XT',7000,4,2022],
['rx-5700-xt','Radeon RX 5700 XT',13500,8,2019],['rx-5700','Radeon RX 5700',12500,8,2019],['rx-5600-xt','Radeon RX 5600 XT',11300,6,2020],['rx-5500-xt','Radeon RX 5500 XT',7600,8,2019],
['rx-vega-64','Radeon RX Vega 64',12500,8,2017],['rx-vega-56','Radeon RX Vega 56',11500,8,2017],['rx-590','Radeon RX 590',8800,8,2018],['rx-580','Radeon RX 580',8500,8,2017],['rx-570','Radeon RX 570',7300,4,2017],['rx-480','Radeon RX 480',8000,8,2016],['rx-470','Radeon RX 470',6800,4,2016],['rx-460','Radeon RX 460',3500,4,2016],['r9-390','Radeon R9 390',7500,8,2015],['r9-290','Radeon R9 290',6600,4,2013],['r7-370','Radeon R7 370',3500,2,2015],
['arc-b580','Intel Arc B580',18500,12,2024],['arc-b570','Intel Arc B570',16500,10,2025],['arc-a770','Intel Arc A770',16000,16,2022],['arc-a750','Intel Arc A750',14500,8,2022],['arc-a580','Intel Arc A580',12500,8,2023],['arc-a380','Intel Arc A380',5000,6,2022],
['igpu-radeon-890m','Radeon 890M (iGPU)',5200,2,2024],['igpu-radeon-780m','Radeon 780M (iGPU)',3800,2,2023],['igpu-vega-8','Radeon Vega 8 (iGPU)',1700,2,2018],['igpu-intel-iris-xe','Intel Iris Xe (iGPU)',2200,2,2020],['igpu-intel-uhd-630','Intel UHD 630 (iGPU)',1000,1,2017],
['rtx-5090-laptop','RTX 5090 Laptop',33000,24,2025],['rtx-5080-laptop','RTX 5080 Laptop',27500,16,2025],['rtx-5070-ti-laptop','RTX 5070 Ti Laptop',23500,12,2025],['rtx-5070-laptop','RTX 5070 Laptop',20000,8,2025],['rtx-5060-laptop','RTX 5060 Laptop',17500,8,2025],
['rtx-4090-laptop','RTX 4090 Laptop',29500,16,2023],['rtx-4080-laptop','RTX 4080 Laptop',25500,12,2023],['rtx-4070-laptop','RTX 4070 Laptop',20500,8,2023],['rtx-4060-laptop','RTX 4060 Laptop',17500,8,2023],['rtx-4050-laptop','RTX 4050 Laptop',14500,6,2023],
['rtx-3080-ti-laptop','RTX 3080 Ti Laptop',21500,16,2022],['rtx-3070-laptop','RTX 3070 Laptop',17500,8,2021],['rtx-3060-laptop','RTX 3060 Laptop',15500,6,2021],['rtx-3050-laptop','RTX 3050 Laptop',9500,4,2021],
].map(([id,name,score,vram,year])=>({id,name,score,vram,year,vendor:/arc|intel/i.test(name)?'Intel':/radeon|rx-|r9|r7/i.test(name+id)?'AMD':'NVIDIA'}));

// [id, name, score, cores, year]
const C = [
['ultra-9-285k','Core Ultra 9 285K',62000,24,2024],['ultra-7-265k','Core Ultra 7 265K',56000,20,2024],['ultra-5-245k','Core Ultra 5 245K',42000,14,2024],
['i9-14900k','Core i9-14900K',60000,24,2023],['i7-14700k','Core i7-14700K',54000,20,2023],['i5-14600k','Core i5-14600K',42000,14,2023],['i5-14400','Core i5-14400',27000,10,2024],['i3-14100','Core i3-14100',17000,4,2024],
['i9-13900k','Core i9-13900K',59000,24,2022],['i7-13700k','Core i7-13700K',47000,16,2022],['i5-13600k','Core i5-13600K',40000,14,2022],['i5-13400','Core i5-13400',26000,10,2023],['i3-13100','Core i3-13100',16500,4,2023],
['i9-12900k','Core i9-12900K',43000,16,2021],['i7-12700k','Core i7-12700K',35000,12,2021],['i5-12600k','Core i5-12600K',29000,10,2021],['i5-12400','Core i5-12400',21500,6,2022],['i3-12100','Core i3-12100',14500,4,2022],
['i9-11900k','Core i9-11900K',22500,8,2021],['i7-11700k','Core i7-11700K',21500,8,2021],['i5-11600k','Core i5-11600K',19500,6,2021],['i5-11400','Core i5-11400',17500,6,2021],
['i9-10900k','Core i9-10900K',24500,10,2020],['i7-10700k','Core i7-10700K',18500,8,2020],['i5-10600k','Core i5-10600K',15500,6,2020],['i5-10400','Core i5-10400',12800,6,2020],['i3-10100','Core i3-10100',8800,4,2020],
['i9-9900k','Core i9-9900K',17500,8,2018],['i7-9700k','Core i7-9700K',14000,8,2018],['i5-9600k','Core i5-9600K',10200,6,2018],['i5-9400','Core i5-9400',9500,6,2019],['i3-9100','Core i3-9100',6500,4,2019],
['i7-8700k','Core i7-8700K',14000,6,2017],['i5-8600k','Core i5-8600K',10500,6,2017],['i5-8400','Core i5-8400',10000,6,2017],['i3-8100','Core i3-8100',6000,4,2017],
['i7-7700k','Core i7-7700K',9800,4,2017],['i5-7600k','Core i5-7600K',7500,4,2017],['i5-7500','Core i5-7500',6700,4,2017],['i3-7100','Core i3-7100',4300,2,2017],
['i7-6700k','Core i7-6700K',8900,4,2015],['i5-6600k','Core i5-6600K',6800,4,2015],['i5-6500','Core i5-6500',6000,4,2015],['i3-6100','Core i3-6100',4400,2,2015],
['i7-4790k','Core i7-4790K',9000,4,2014],['i7-4770k','Core i7-4770K',8500,4,2013],['i5-4690k','Core i5-4690K',6500,4,2014],['i5-4670k','Core i5-4670K',6300,4,2013],['i5-4460','Core i5-4460',5200,4,2014],['i7-3770k','Core i7-3770K',6900,4,2012],['i5-3570k','Core i5-3570K',5500,4,2012],['i7-2600k','Core i7-2600K',5500,4,2011],['i5-2500k','Core i5-2500K',4200,4,2011],
['ryzen-9-9950x3d','Ryzen 9 9950X3D',58000,16,2025],['ryzen-9-9950x','Ryzen 9 9950X',60000,16,2024],['ryzen-9-9900x','Ryzen 9 9900X',52000,12,2024],['ryzen-7-9800x3d','Ryzen 7 9800X3D',46000,8,2024],['ryzen-7-9700x','Ryzen 7 9700X',35000,8,2024],['ryzen-5-9600x','Ryzen 5 9600X',29500,6,2024],
['ryzen-9-7950x3d','Ryzen 9 7950X3D',48000,16,2023],['ryzen-9-7950x','Ryzen 9 7950X',56000,16,2022],['ryzen-9-7900x','Ryzen 9 7900X',50000,12,2022],['ryzen-7-7800x3d','Ryzen 7 7800X3D',41000,8,2023],['ryzen-7-7700x','Ryzen 7 7700X',31500,8,2022],['ryzen-7-7700','Ryzen 7 7700',31000,8,2023],['ryzen-5-7600x','Ryzen 5 7600X',28500,6,2022],['ryzen-5-7600','Ryzen 5 7600',27500,6,2023],
['ryzen-9-5950x','Ryzen 9 5950X',40000,16,2020],['ryzen-9-5900x','Ryzen 9 5900X',34500,12,2020],['ryzen-7-5800x3d','Ryzen 7 5800X3D',32500,8,2022],['ryzen-7-5800x','Ryzen 7 5800X',24500,8,2020],['ryzen-7-5700x','Ryzen 7 5700X',23500,8,2022],['ryzen-5-5600x','Ryzen 5 5600X',22000,6,2020],['ryzen-5-5600','Ryzen 5 5600',21500,6,2022],['ryzen-5-5500','Ryzen 5 5500',18500,6,2022],['ryzen-5-5600g','Ryzen 5 5600G',19800,6,2021],
['ryzen-7-8700g','Ryzen 7 8700G',29000,8,2024],['ryzen-5-8600g','Ryzen 5 8600G',23000,6,2024],
['ryzen-9-3950x','Ryzen 9 3950X',36000,16,2019],['ryzen-9-3900x','Ryzen 9 3900X',31500,12,2019],['ryzen-7-3800x','Ryzen 7 3800X',23500,8,2019],['ryzen-7-3700x','Ryzen 7 3700X',22500,8,2019],['ryzen-5-3600x','Ryzen 5 3600X',18500,6,2019],['ryzen-5-3600','Ryzen 5 3600',18000,6,2019],['ryzen-3-3300x','Ryzen 3 3300X',12500,4,2020],['ryzen-3-3100','Ryzen 3 3100',11000,4,2020],
['ryzen-7-2700x','Ryzen 7 2700X',17000,8,2018],['ryzen-5-2600x','Ryzen 5 2600X',14500,6,2018],['ryzen-5-2600','Ryzen 5 2600',14000,6,2018],['ryzen-7-1800x','Ryzen 7 1800X',15000,8,2017],['ryzen-7-1700','Ryzen 7 1700',14000,8,2017],['ryzen-5-1600','Ryzen 5 1600',12000,6,2017],['ryzen-5-1500x','Ryzen 5 1500X',9500,4,2017],['ryzen-3-1300x','Ryzen 3 1300X',6500,4,2017],
['fx-8350','AMD FX-8350',6500,8,2012],['fx-6300','AMD FX-6300',5000,6,2012],
].map(([id,name,score,cores,year])=>({id,name,score,cores,year,vendor:/ryzen|fx/.test(id)?'AMD':'Intel'}));

const T = (g,c,r,v=null)=>({gpu:g,cpu:c,ram:r,vram:v});
// [name, steamAppId, year, genres, min, rec, ultraGpu, storageGB]
const Gm = [
['Cyberpunk 2077',1091500,2020,['RPG','Open World'],T('gtx-1060','i7-6700k',12),T('rtx-2060-super','i7-12700k',16),'rtx-4080',70],
['Elden Ring',1245620,2022,['RPG','Action'],T('gtx-1060','i5-8400',12),T('gtx-1070','i7-8700k',16),'rtx-3070',60],
["Baldur's Gate 3",1086940,2023,['RPG'],T('gtx-970','i5-4690k',8),T('rtx-2060-super','i7-8700k',16),'rtx-3080',150],
['Red Dead Redemption 2',1174180,2019,['Action','Open World'],T('gtx-770','i5-2500k',8),T('gtx-1060','i7-4770k',12),'rtx-3080',150],
['Grand Theft Auto V',271590,2015,['Action','Open World'],T('gtx-760','i5-3570k',4),T('gtx-970','i5-3570k',8),'rtx-2070',90],
['The Witcher 3: Wild Hunt',292030,2015,['RPG','Open World'],T('gtx-770','i5-2500k',6),T('gtx-1070','i7-3770k',8),'rtx-3060-ti',50],
['Counter-Strike 2',730,2023,['Shooter','Esports'],T('gtx-1050-ti','i5-4690k',8),T('gtx-1660-super','i5-8400',16),'rtx-3060',85],
['Apex Legends',1172470,2020,['Shooter','Battle Royale'],T('gtx-970','i5-3570k',6),T('gtx-1070','i5-8400',8),'rtx-3070',56],
['Stardew Valley',413150,2016,['Indie','Simulation'],T('igpu-intel-uhd-630','i5-2500k',2),T('igpu-intel-uhd-630','i5-4460',4),'gtx-1050',1],
['Hades',1145360,2020,['Indie','Roguelike'],T('igpu-intel-uhd-630','i5-2500k',4),T('gtx-960','i5-4460',8),'gtx-1050-ti',15],
['Hades II',1145350,2025,['Indie','Roguelike'],T('igpu-intel-iris-xe','i5-4460',8),T('gtx-1050-ti','i5-6500',8),'gtx-1660',10],
['Hollow Knight',367520,2017,['Indie','Metroidvania'],T('igpu-intel-uhd-630','i5-2500k',4),T('igpu-intel-uhd-630','i5-4460',4),'gtx-750-ti',9],
['Hollow Knight: Silksong',1030300,2025,['Indie','Metroidvania'],T('igpu-intel-uhd-630','i5-2500k',4),T('gtx-750-ti','i5-4460',8),'gtx-1050',6],
['Starfield',1716740,2023,['RPG','Space'],T('gtx-1070-ti','ryzen-5-2600x',16),T('rtx-2080','ryzen-5-3600x',16),'rtx-4080',125],
['Hogwarts Legacy',990080,2023,['RPG','Open World'],T('gtx-960','i5-6600k',16),T('rtx-2080','i7-8700k',16),'rtx-4070-ti',85],
['Black Myth: Wukong',2358720,2024,['Action','RPG'],T('gtx-1060','i5-8400',16),T('rtx-2060','i7-9700k',16),'rtx-4080',130],
['Monster Hunter Wilds',2246340,2025,['Action','RPG'],T('gtx-1660-super','i5-10400',16),T('rtx-4060','i5-11600k',16),'rtx-4080',75],
['Helldivers 2',553850,2024,['Shooter','Co-op'],T('gtx-1050-ti','i7-4790k',8),T('rtx-2060','ryzen-7-3700x',16),'rtx-3070',100],
['Palworld',1623730,2024,['Survival','Open World'],T('gtx-1050-ti','i5-3570k',16),T('gtx-1660-ti','i9-9900k',32),'rtx-3070',40],
['Lethal Company',1966720,2023,['Indie','Co-op'],T('gtx-960','i5-6500',8),T('gtx-1060','i5-8400',8),'gtx-1660',1],
['Dota 2',570,2013,['MOBA','Esports'],T('igpu-intel-uhd-630','i5-2500k',4),T('gtx-960','i5-4460',8),'gtx-1050-ti',60],
['Rocket League',252950,2015,['Sports','Esports'],T('gtx-760','i5-3570k',4),T('gtx-1060','i5-4460',8),'gtx-1660',20],
['Rust',252490,2018,['Survival','Multiplayer'],T('gtx-960','i7-4790k',10),T('gtx-1070','i7-8700k',16),'rtx-3070',25],
['Forza Horizon 5',1551360,2021,['Racing'],T('gtx-970','i5-4460',8),T('gtx-1070','i7-8700k',16),'rtx-3070',110],
['DOOM Eternal',782330,2020,['Shooter'],T('gtx-1050-ti','i5-3570k',8),T('gtx-1080','i7-6700k',8),'rtx-3070',80],
['DOOM: The Dark Ages',3017860,2025,['Shooter'],T('rtx-2060','i7-10700k',16),T('rtx-3070','ryzen-7-5700x',16),'rtx-4080',100],
['Warhammer 40,000: Space Marine 2',2183900,2024,['Action','Shooter'],T('gtx-1060','i5-8400',8),T('rtx-3060','i7-9700k',16),'rtx-4070-ti',75],
['Factorio',427520,2020,['Strategy','Simulation'],T('igpu-intel-uhd-630','i5-4460',4),T('gtx-750-ti','i7-6700k',8),'gtx-1050',5],
['Satisfactory',526870,2024,['Simulation','Co-op'],T('gtx-1050-ti','i5-6500',8),T('gtx-1070','ryzen-5-3600',16),'rtx-3070',20],
['Sid Meier\'s Civilization VI',289070,2016,['Strategy'],T('gtx-770','i3-6100',4),T('gtx-1050-ti','i5-6600k',8),'gtx-1660',12],
['Resident Evil 4',2050650,2023,['Horror','Action'],T('gtx-1050-ti','ryzen-5-1500x',8),T('gtx-1070','ryzen-5-3600',16),'rtx-3070',60],
['Kingdom Come: Deliverance II',1771300,2025,['RPG','Open World'],T('gtx-1060','i5-8400',16),T('rtx-2060-super','i5-12400',16),'rtx-4070',100],
['Indiana Jones and the Great Circle',2677660,2024,['Adventure','Action'],T('rtx-2060','i7-10700k',16),T('rtx-3070','ryzen-7-5800x',16),'rtx-4080',130],
['S.T.A.L.K.E.R. 2',1643320,2024,['Shooter','RPG'],T('gtx-1060','i7-7700k',16),T('rtx-2070-super','ryzen-5-5600x',16),'rtx-4080',160],
['Marvel Rivals',2767030,2024,['Shooter','Hero'],T('gtx-1060','i5-8400',16),T('rtx-2060','i7-9700k',16),'rtx-3070',70],
['Path of Exile 2',2694490,2024,['ARPG'],T('gtx-1060','i5-6600k',12),T('rtx-2060','i5-8400',16),'rtx-3070',100],
['Battlefield 6',2807960,2025,['Shooter'],T('rtx-2060','i5-8400',16),T('rtx-3060-ti','ryzen-7-3700x',16),'rtx-4070-ti',55],
['Clair Obscur: Expedition 33',1903340,2025,['RPG'],T('gtx-1060','i5-8400',16),T('rtx-2060-super','i7-9700k',16),'rtx-4070',55],
["Assassin's Creed Shadows",3159330,2025,['Action','Open World'],T('gtx-1070','i7-8700k',16),T('rtx-3060-ti','ryzen-5-3600',16),'rtx-4080',115],
['Overwatch 2',2357570,2023,['Shooter','Hero'],T('gtx-1050','i5-6600k',6),T('gtx-1660','i7-8700k',8),'rtx-3060',50],
['Rainbow Six Siege',359550,2015,['Shooter','Esports'],T('gtx-960','i5-4460',8),T('gtx-1070','i7-6700k',16),'rtx-2070',90],
['PUBG: Battlegrounds',578080,2017,['Shooter','Battle Royale'],T('gtx-960','i5-4460',8),T('gtx-1060','i5-6600k',16),'rtx-2070',40],
['Terraria',105600,2011,['Indie','Sandbox'],T('igpu-intel-uhd-630','i5-2500k',2),T('igpu-intel-uhd-630','i5-4460',4),'gtx-750-ti',1],
['Skyrim Special Edition',489830,2016,['RPG'],T('gtx-780','i5-2500k',8),T('gtx-1060','i7-3770k',8),'gtx-1660',12],
['Fallout 4',377160,2015,['RPG'],T('gtx-780','i5-2500k',8),T('gtx-1060','i7-4790k',8),'gtx-1660',30],
['Subnautica',264710,2018,['Survival','Adventure'],T('gtx-770','i5-4460',4),T('gtx-1060','i7-4770k',8),'gtx-1660',20],
['Sekiro: Shadows Die Twice',814380,2019,['Action'],T('gtx-970','i3-6100',4),T('gtx-1060','i7-7700k',8),'rtx-2070',25],
['Dark Souls III',374320,2016,['Action','RPG'],T('gtx-750-ti','i3-6100',8),T('gtx-970','i7-4790k',8),'gtx-1660',25],
['Control',870780,2019,['Action','Adventure'],T('gtx-780','i5-4690k',8),T('gtx-1660','i5-8400',16),'rtx-3070',42],
['Death Stranding',1190460,2020,['Action','Adventure'],T('gtx-1050','i5-3570k',8),T('gtx-1060','i7-3770k',8),'rtx-2070',80],
['Horizon Zero Dawn',1151640,2020,['Action','Open World'],T('gtx-780','i5-2500k',8),T('gtx-1060','ryzen-5-1500x',16),'rtx-2070',100],
["Marvel's Spider-Man Remastered",1817070,2022,['Action','Open World'],T('gtx-960','i3-6100',8),T('gtx-1060','i5-8400',16),'rtx-3070',75],
['God of War',1593500,2022,['Action','Adventure'],T('gtx-960','i5-6600k',8),T('gtx-1060','i5-6600k',8),'rtx-2070',70],
['Dead Space',1693980,2023,['Horror'],T('gtx-1060','i5-8600k',16),T('rtx-2070','ryzen-5-3600',16),'rtx-3080',50],
['Lies of P',1627720,2023,['Action','RPG'],T('gtx-1650','i5-7500',8),T('gtx-1660','i7-8700k',16),'rtx-3060',50],
['Remnant II',1282100,2023,['Action','Co-op'],T('gtx-1650','ryzen-5-3600',16),T('rtx-2070','ryzen-5-5600x',16),'rtx-3080',130],
['Sons of the Forest',1326470,2023,['Survival','Horror'],T('gtx-1060','i5-8400',12),T('rtx-2060','i7-9700k',16),'rtx-3070',20],
['Resident Evil Village',1196590,2021,['Horror'],T('gtx-1050-ti','ryzen-3-1300x',8),T('gtx-1070','ryzen-5-3600',16),'rtx-2070',28],
['Mount & Blade II: Bannerlord',261550,2022,['Strategy','RPG'],T('gtx-960','i5-6600k',8),T('gtx-1060','i7-8700k',16),'rtx-2070',60],
['Left 4 Dead 2',550,2009,['Shooter','Co-op'],T('igpu-intel-uhd-630','i5-2500k',2),T('igpu-intel-uhd-630','i5-4460',4),'gtx-750-ti',13],
].map(([name,appid,year,genres,min,rec,ultra,storage])=>({id:'s'+appid,appid,name,year,genres,req:{min,rec,ultra:{gpu:ultra}},storage,source:'seed'}));

const gids=new Set(G.map(x=>x.id)), cids=new Set(C.map(x=>x.id));
for (const g of Gm) for (const t of ['min','rec']) {
  if(!gids.has(g.req[t].gpu)) throw new Error(`${g.name} ${t} gpu ${g.req[t].gpu}`);
  if(!cids.has(g.req[t].cpu)) throw new Error(`${g.name} ${t} cpu ${g.req[t].cpu}`);
  if(!gids.has(g.req.ultra.gpu)) throw new Error(`${g.name} ultra ${g.req.ultra.gpu}`);
}
out('gpus.json',G); out('cpus.json',C);
out('games.json',Gm);
if(!existsSync(new URL('../site/data/components.extra.json',import.meta.url))) out('components.extra.json',{gpus:[],cpus:[]});
out('meta.json',{updatedAt:new Date().toISOString(),games:Gm.length,gpus:G.length,cpus:C.length,newGames:[],newComponents:[]});
console.log(`gpus ${G.length}, cpus ${C.length}, games ${Gm.length}`);
