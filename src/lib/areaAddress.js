export const addressKeys = ["regionCode", "subRegionCode", "provinceCode", "communeCode"];

export function addressValidationError(form) {
  if (addressKeys.some(key => !form[key]?.trim())) return "farmAreas.incompleteAddress";
  if (!form.address?.trim()) return "farmAreas.detailRequired";
  return null;
}

export function changeAreaField(form, field, value) {
  const next = { ...form, [field]: value };
  const level = addressKeys.indexOf(field);
  if (level !== -1 && value !== form[field]) {
    for (const key of addressKeys.slice(level + 1)) next[key] = "";
  }
  return next;
}

export function addressOptions(regions, form) {
  const region = regions.find(item => item.code === form.regionCode);
  const subRegion = region?.sub_regions.find(item => item.code === form.subRegionCode);
  const province = subRegion?.provinces.find(item => item.code === form.provinceCode);
  return {
    regionCode: regions,
    subRegionCode: region?.sub_regions ?? [],
    provinceCode: subRegion?.provinces ?? [],
    communeCode: province?.communes ?? [],
  };
}

function foldText(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

export function filterAdministrativeUnits(items, input) {
  const query = foldText(input);
  if (!query) return items;
  const tokens = query.split(" ");
  return items.filter(({ name, code }) => {
    const label = foldText(name);
    return code.toLowerCase().startsWith(query) || tokens.every(part => label.includes(part)) ||
      label.split(" ").map(word => word[0]).join("").includes(tokens.join(""));
  });
}

export function addressRequest(key) {
  const [regionCode, subRegionCode, provinceCode, communeCode, address] = JSON.parse(key);
  return { regionCode, subRegionCode, provinceCode, communeCode, address };
}
