// Regression corpus: expected open preferences, independent of closed options.
module.exports = [
["Combo 1","¼ de pollo ó costilla churrasco ó mojarra + 2 gaseosas 250ml",["gaseosas"]],
["Combo 2","Arroz chino, ½ pollo, papa y gaseosa",["gaseosa"]],
["Combo 3","½ pollo, arroz chino y gaseosa",["gaseosa"]],
["Combo 4","Hamburguesa + papa o yuca + gaseosa a elección",["gaseosa"]],
["Combo 5","Pizza + gaseosa",["gaseosa"]],
["Combo 6","Mojarra + arroz y ensalada",[]],
["Combo 7","Doro wat, injera y ensalada",[]],
["Combo 8","Causa limeña, chicha morada y cancha",[]],
["Combo 9","Mafé de res, arroz blanco y agua",["agua"]],
["Combo 10","Pescado a elegir: corvina o róbalo + patacón",[]],
["Combo 11","Arepa de choclo + café o chocolate",[]],
["Combo 12","Falafel + hummus + limonada",[]],
["Combo 13","Burrito + bebida a elegir: agua o té frío",[]],
["Combo 14","Sancocho de gallina + arroz + aguacate",[]],
["Combo 15","Pizza familiar, elige hasta 3 sabores: hawaiana, pollo, champiñones",[]],
["Khachapuri","Pan horneado con queso y huevo",[]],
["Okonomiyaki","Col, huevo y salsa japonesa",[]],
["Tostacos","Tocineta, queso y salsa de la casa",[]]
].map(([nombre,descripcion,esperadas])=>({nombre,descripcion,esperadas}));
