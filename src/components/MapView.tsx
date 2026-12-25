import "leaflet/dist/leaflet.css"
import type { TFunction } from "i18next"
import { MapPin } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import type { Barbershop } from "#/types"

const leafletPromise = import("leaflet")

interface MapViewProps {
	shops: Barbershop[]
	onShopClick?: (slug: string) => void
}

const hasCoords = (s: Barbershop): s is Barbershop & { lat: number; lng: number } =>
	s.lat !== undefined && s.lng !== undefined

const DEFAULT_CENTER: [number, number] = [37.9838, 23.7275]
const DEFAULT_ZOOM = 12

const MARKER_ICON_HTML =
	'<div class="map-marker"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg></div>'

function buildPopup(
	shop: Barbershop & { lat: number; lng: number },
	bookLabel: string,
	reviewsLabel: string,
): HTMLElement {
	const root = document.createElement("div")
	root.className = "map-popup"

	const name = document.createElement("div")
	name.className = "map-popup-title"
	name.textContent = shop.name

	const address = document.createElement("div")
	address.className = "map-popup-address"
	address.textContent = `${shop.address}, ${shop.city}`

	const rating = document.createElement("div")
	rating.className = "map-popup-rating"
	rating.textContent = `${shop.rating.toFixed(1)} / 5 (${reviewsLabel})`

	const link = document.createElement("a")
	link.className = "map-popup-link"
	link.href = `/barbershops/${encodeURIComponent(shop.slug)}`
	link.textContent = `${bookLabel} →`

	root.append(name, address, rating, link)
	return root
}

function syncMarkers(
	L: typeof import("leaflet"),
	map: L.Map,
	shops: (Barbershop & { lat: number; lng: number })[],
	markers: L.Marker[],
	onShopClick: ((slug: string) => void) | undefined,
	t: TFunction,
) {
	for (const marker of markers) marker.remove()
	markers.length = 0
	if (shops.length === 0) return

	const icon = L.divIcon({
		html: MARKER_ICON_HTML,
		iconSize: [32, 32],
		iconAnchor: [16, 32],
		popupAnchor: [0, -36],
	})
	const bounds: [number, number][] = []

	for (const shop of shops) {
		const marker = L.marker([shop.lat, shop.lng], { icon })
			.addTo(map)
			.bindPopup(
				buildPopup(shop, t("map.bookNowArrow"), t("map.reviewsCount", { count: shop.reviewCount })),
			)
		if (onShopClick) marker.on("click", () => onShopClick(shop.slug))
		markers.push(marker)
		bounds.push([shop.lat, shop.lng])
	}

	map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14, animate: false })
}

export default function MapView({ shops, onShopClick }: MapViewProps) {
	const { t } = useTranslation()
	const mapRef = useRef<L.Map | null>(null)
	const mapContainerRef = useRef<HTMLDivElement>(null)
	const markersRef = useRef<L.Marker[]>([])
	const [ready, setReady] = useState(false)

	const shopsWithCoords = useMemo(() => shops.filter(hasCoords), [shops])

	useEffect(() => {
		if (!mapContainerRef.current || mapRef.current) return

		let cancelled = false

		void leafletPromise.then((L) => {
			if (cancelled || !mapContainerRef.current) return
			const map = L.map(mapContainerRef.current, {
				center: DEFAULT_CENTER,
				zoom: DEFAULT_ZOOM,
				zoomControl: true,
				scrollWheelZoom: false,
				// Zoom transitions schedule a timeout that crashes if the map is
				// unmounted mid-transition (leaflet's _onZoomTransitionEnd).
				zoomAnimation: false,
			})
			L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
				attribution: "© OpenStreetMap contributors",
				maxZoom: 19,
			}).addTo(map)
			mapRef.current = map
			setReady(true)
		})

		return () => {
			cancelled = true
			mapRef.current?.remove()
			mapRef.current = null
		}
	}, [])

	useEffect(() => {
		if (!ready) return
		void leafletPromise.then((L) => {
			if (mapRef.current) {
				syncMarkers(L, mapRef.current, shopsWithCoords, markersRef.current, onShopClick, t)
			}
		})
	}, [ready, shopsWithCoords, onShopClick, t])

	return (
		<div className="relative rounded-(--radius-lg) overflow-hidden border border-(--border) h-125">
			<div ref={mapContainerRef} className="w-full h-full" />
			{shopsWithCoords.length === 0 && (
				<div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
					<MapPin size={28} className="mb-2 text-(--text-subtle) opacity-40" />
					<p className="text-sm font-medium text-(--text-muted)">{t("map.noLocations")}</p>
					<p className="text-xs mt-1 text-(--text-subtle)">{t("map.noLocationsHint")}</p>
				</div>
			)}
			<div className="absolute bottom-3 right-3 px-3 py-1 rounded-full text-xs font-medium text-white/70 bg-black/40 backdrop-blur-md border border-white/8 z-[1000]">
				{t("map.shopsOnMap", { count: shopsWithCoords.length })}
			</div>
		</div>
	)
}
