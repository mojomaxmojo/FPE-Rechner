import { useMemo, useState } from "react";
import { useFoodSearch } from "@/hooks/useFoodSearch";
import { useDebounce } from "@/hooks/useDebounce";
import { searchStaples } from "@/lib/staples";
import { addToCache, searchCache, getCachedFoods } from "@/lib/offCache";
import type { FoodItem } from "@/types/nutrition";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { Loader2 } from "lucide-react";

interface FoodSearchProps {
  onSelect: (item: FoodItem) => void;
}

export function FoodItemCard({ item, onSelect }: { item: FoodItem; onSelect: (item: FoodItem) => void }) {
  return (
    <Card
      className="cursor-pointer hover:bg-muted/50 transition-colors"
      onClick={() => onSelect(item)}
    >
      <CardContent className="p-3">
        <p className="font-medium">{item.name}</p>
        {item.brand && (
          <p className="text-sm text-muted-foreground">{item.brand}</p>
        )}
        <p className="text-xs text-muted-foreground mt-1">
          {item.nutrientsPer100g.kcal} kcal / 100g ·{" "}
          {item.nutrientsPer100g.carbsG}g KH ·{" "}
          {item.nutrientsPer100g.proteinG}g Eiweiß ·{" "}
          {item.nutrientsPer100g.fatG}g Fett
        </p>
      </CardContent>
    </Card>
  );
}

export function FoodSearch({ onSelect }: FoodSearchProps) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);

  const online = useFoodSearch(debouncedQuery);

  const [barcodeQuery, setBarcodeQuery] = useState("");
  const debouncedBarcode = useDebounce(barcodeQuery, 500);
  const barcodeLookup = useFoodSearch(debouncedBarcode);

  const stapleResults =
    query.trim().length > 0 ? searchStaples(query, 20) : [];

  // Products remembered from earlier online searches — always available offline.
  const cachedResults = useMemo(
    () => (query.trim().length > 0 ? searchCache(query, 20) : []),
    [query],
  );

  const isBarcode = /^\d{8,14}$/.test(barcodeQuery.replace(/[\s\-]/g, ""));

  const barcodeCached = useMemo(() => {
    if (!isBarcode) return null;
    const normalized = barcodeQuery.replace(/[\s\-]/g, "");
    return (
      getCachedFoods().find((item) => item.id === `off:${normalized}`) ?? null
    );
  }, [isBarcode, barcodeQuery]);

  const handleSelect = (item: FoodItem) => {
    addToCache(item);
    onSelect(item);
  };

  return (
    <Tabs defaultValue="staples" className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="staples">Lebensmittel</TabsTrigger>
        <TabsTrigger value="packaged">Verpackt (OFF)</TabsTrigger>
        <TabsTrigger value="barcode">Barcode</TabsTrigger>
      </TabsList>

      <TabsContent value="staples" className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="staples-search">Lebensmittel suchen (offline, Deutsch)</Label>
          <Input
            id="staples-search"
            type="text"
            placeholder="z.B. Butter, Hack, Apfel, Käse"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {stapleResults.length > 0 && (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {stapleResults.map((item) => (
              <FoodItemCard key={item.id} item={item} onSelect={handleSelect} />
            ))}
          </div>
        )}

        {cachedResults.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Gemerkt (offline verfügbar)</p>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {cachedResults.map((item) => (
                <FoodItemCard key={item.id} item={item} onSelect={handleSelect} />
              ))}
            </div>
          </div>
        )}

        {query.trim().length > 0 && stapleResults.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Kein Treffer in der lokalen Datenbank. Versuche den Reiter „Verpackt (OFF)“.
          </p>
        )}
      </TabsContent>

      <TabsContent value="packaged" className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="packaged-search">Verpackte Produkte (Open Food Facts, online)</Label>
          <Input
            id="packaged-search"
            type="text"
            placeholder="z.B. Butter, Milbona Butter, Haribo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {online.isLoading && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            Suche läuft…
          </div>
        )}

        {online.error && (
          <p className="text-sm text-destructive">
            Fehler bei der Suche. Online? Bitte später erneut versuchen.
          </p>
        )}

        {online.data && online.data.length > 0 && (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {online.data.map((item) => (
              <FoodItemCard key={item.id} item={item} onSelect={handleSelect} />
            ))}
          </div>
        )}

        {cachedResults.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Gemerkt (offline verfügbar)</p>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {cachedResults.map((item) => (
                <FoodItemCard key={item.id} item={item} onSelect={handleSelect} />
              ))}
            </div>
          </div>
        )}

        {online.data && online.data.length === 0 && debouncedQuery.trim().length > 0 && !online.isLoading && (
          <p className="text-sm text-muted-foreground">Keine Ergebnisse gefunden.</p>
        )}
      </TabsContent>

      <TabsContent value="barcode" className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="barcode-search">Barcode / EAN eingeben oder scannen</Label>
          <div className="flex gap-2">
            <Input
              id="barcode-search"
              type="text"
              inputMode="numeric"
              placeholder="z.B. 4000405002377"
              value={barcodeQuery}
              onChange={(e) => setBarcodeQuery(e.target.value)}
            />
            <BarcodeScanner onDetected={(code) => setBarcodeQuery(code)} />
          </div>
        </div>

        {barcodeLookup.isLoading && isBarcode && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            Produkt wird gesucht…
          </div>
        )}

        {barcodeLookup.error && isBarcode && (
          <p className="text-sm text-destructive">Fehler bei der Produktsuche.</p>
        )}

        {isBarcode && barcodeLookup.data && barcodeLookup.data.length > 0 && (
          <div className="space-y-2">
            {barcodeLookup.data.map((item) => (
              <FoodItemCard key={item.id} item={item} onSelect={handleSelect} />
            ))}
          </div>
        )}

        {isBarcode && barcodeLookup.data && barcodeLookup.data.length === 0 && !barcodeLookup.isLoading && barcodeCached && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Aus gemerkten Produkten (offline)</p>
            <FoodItemCard item={barcodeCached} onSelect={handleSelect} />
          </div>
        )}

        {isBarcode && barcodeLookup.data && barcodeLookup.data.length === 0 && !barcodeLookup.isLoading && (
          <p className="text-sm text-muted-foreground">
            Kein Produkt für diesen Barcode gefunden.
          </p>
        )}
      </TabsContent>
    </Tabs>
  );
}
