#!/usr/bin/env python3
"""Regenerate src/lib/realworld/countries.ts from the World Bank WDI API.

Pulls country metadata (capital, coordinates, region, income) plus yearly
2019-2025 population, GDP (current US$) and GDP per capita for every
economy with a 2022 population, aggregates excluded. Run from the repo
root:  python3 scripts/fetch-worldbank.py
"""
import json
import pathlib
import urllib.request

YEARS = list(range(2019, 2026))
INDICATORS = {
    "pop": "SP.POP.TOTL",
    "gdp": "NY.GDP.MKTP.CD",
    "gdppc": "NY.GDP.PCAP.CD",
}


def get(url):
    with urllib.request.urlopen(url, timeout=90) as r:
        return json.load(r)


def main():
    data = {}
    for key, code in INDICATORS.items():
        rows = get(
            f"https://api.worldbank.org/v2/country/all/indicator/{code}"
            f"?date={YEARS[0]}:{YEARS[-1]}&format=json&per_page=20000"
        )[1]
        m = {}
        for row in rows:
            if row["value"] is not None:
                m.setdefault(row["countryiso3code"], {})[int(row["date"])] = row["value"]
        data[key] = m

    meta = get("https://api.worldbank.org/v2/country/all?format=json&per_page=400")[1]
    countries = []
    for c in meta:
        if c["region"]["value"].strip() == "Aggregates":
            continue
        iso3 = c["id"]
        if 2022 not in data["pop"].get(iso3, {}):
            continue
        series = []
        for y in YEARS:
            p = data["pop"].get(iso3, {}).get(y)
            g = data["gdp"].get(iso3, {}).get(y)
            pc = data["gdppc"].get(iso3, {}).get(y)
            if p is None and g is None and pc is None:
                continue
            series.append([y, p, round(g / 1e9, 3) if g else None, round(pc) if pc else None])
        countries.append(
            {
                "code": iso3,
                "iso2": c["iso2Code"].lower(),
                "name": c["name"],
                "capital": c["capitalCity"],
                "lat": float(c["latitude"]) if c["latitude"] else None,
                "lon": float(c["longitude"]) if c["longitude"] else None,
                "region": c["region"]["value"].strip(),
                "income": c["incomeLevel"]["value"].strip(),
                "series": series,
            }
        )
    countries.sort(key=lambda x: x["name"])

    out = [
        "/**",
        " * Real-world country baseline, generated from the World Bank WDI API",
        " * (api.worldbank.org/v2): population (SP.POP.TOTL), GDP in current",
        " * US$ billions (NY.GDP.MKTP.CD) and GDP per capita",
        " * (NY.GDP.PCAP.CD), yearly 2019-2025, plus capital, coordinates,",
        " * region and income level. Aggregates are excluded; territories",
        " * with a 2022 population are kept. Regenerate with",
        " * scripts/fetch-worldbank.py.",
        " *",
        " * series rows are [year, population, gdpBnUsd, gdpPerCapitaUsd].",
        " */",
        'import type { RwCountry } from "./types";',
        "",
        "export const RW_COUNTRIES: RwCountry[] = [",
    ]
    for c in countries:
        series = ", ".join(
            "[" + ",".join("null" if v is None else str(v) for v in row) + "]"
            for row in c["series"]
        )
        out.append("\t{")
        out.append(
            f'\t\tcode: "{c["code"]}", iso2: "{c["iso2"]}", name: {json.dumps(c["name"])}, '
            f'capital: {json.dumps(c["capital"])},'
        )
        out.append(
            f'\t\tlat: {c["lat"] if c["lat"] is not None else "null"}, '
            f'lon: {c["lon"] if c["lon"] is not None else "null"},'
        )
        out.append(f'\t\tregion: {json.dumps(c["region"])}, income: {json.dumps(c["income"])},')
        out.append(f"\t\tseries: [{series}]")
        out.append("\t},")
    out.append("];")
    out.append("")
    out.append("export const RW_COUNTRY_BY_CODE: Record<string, RwCountry> = Object.fromEntries(")
    out.append("\tRW_COUNTRIES.map((c) => [c.code, c])")
    out.append(");")
    out.append("")

    target = pathlib.Path("src/lib/realworld/countries.ts")
    target.write_text("\n".join(out))
    print(f"wrote {len(countries)} countries to {target}")


if __name__ == "__main__":
    main()
