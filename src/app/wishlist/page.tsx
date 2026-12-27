'use client'

import { useMemo } from 'react'
import Link from '@/components/ShopLink'
import { ProductImage } from '@/components/ProductImage'
import {
  Heart,
  ShoppingBag,
  Trash2,
  Eye,
  Sparkles,
  LogIn,
  UserPlus,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { ClientStateProvider, useClientState } from '@/lib/client-state'
import { resolveProductDetails } from '@/lib/catalog-data'

function WishlistContent() {
  const {
    session,
    isHydrated,
    wishlistItems,
    wishlistLoading,
    catalogProducts,
    addToCart,
    removeWishlistItem,
  } = useClientState()

  const hydratedEntries = useMemo(() => {
    const byId = new Map(
      catalogProducts.map((p, idx) => [p.id, resolveProductDetails(p, idx)]),
    )
    return wishlistItems.map((entry) => {
      const live = byId.get(entry.id)
      return {
        id: entry.id,
        name: live?.name || entry.name,
        category: live?.parentCategory || entry.category || 'Agarbathis',
        subcategory: live?.subcategory || '',
        price: live?.price || entry.price,
        originalPrice: live?.originalPrice ?? live?.price ?? entry.price,
        image: live?.image || entry.image,
        inStock: live ? live.inStock : false,
        stock: live?.stock,
      }
    })
  }, [catalogProducts, wishlistItems])

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D0F13]">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm text-[#7A5C38]">
            <Link href="/" className="hover:text-[#5E121B] font-medium transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
            <span className="font-semibold text-[#5E121B]">Wishlist</span>
          </nav>

          <Link
            href="/collection"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#5E121B] hover:text-[#9E6822] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Continue Shopping</span>
          </Link>
        </div>

        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#5E121B]">
            Your Saved Wishlist
          </h1>
          <p className="text-sm text-[#7A5C38] mt-1">
            {!isHydrated
              ? 'Loading your saved fragrances...'
              : session
                ? `${hydratedEntries.length} ${hydratedEntries.length === 1 ? 'fragrance' : 'fragrances'} saved to ${session.name}'s account`
                : 'Sign in to view and sync your private saved fragrances across devices.'}
          </p>
        </div>

        {!isHydrated ? (
          <div role="status" aria-label="Loading" className="py-20 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
          </div>
        ) : !session ? (
          <div className="max-w-xl mx-auto rounded-2xl bg-white border border-[#E6DAC4] shadow-sm p-8 sm:p-10 text-center">
            <div className="w-16 h-16 rounded-full bg-[#5E121B]/10 text-[#5E121B] flex items-center justify-center mx-auto mb-4">
              <Heart className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[#3D0D14]">Sign in to access your Wishlist</h2>
            <p className="text-sm text-[#7A5C38] mt-2 mb-6">
              Your saved fragrances are linked privately to your account so they stay synced across sessions and devices.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/login?next=/wishlist">
                <Button className="w-full sm:w-auto bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] px-6 h-11 font-semibold">
                  <LogIn className="w-4 h-4 mr-2" /> Sign In
                </Button>
              </Link>
              <Link href="/signup?next=/wishlist">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto border-[#B88A3B]/45 text-[#5E121B] hover:bg-[#FAF6EE] px-6 h-11 font-semibold"
                >
                  <UserPlus className="w-4 h-4 mr-2" /> Create Account
                </Button>
              </Link>
            </div>
          </div>
        ) : wishlistLoading && hydratedEntries.length === 0 ? (
          <div role="status" aria-label="Loading your wishlist" className="py-20 flex items-center justify-center">
            <div className="w-9 h-9 rounded-full border-4 border-[#5E121B] border-t-transparent animate-spin" />
          </div>
        ) : hydratedEntries.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl bg-white border border-[#E6DAC4] shadow-sm p-10 text-center">
            <div className="w-16 h-16 rounded-full bg-[#D4A853]/15 text-[#9E6822] flex items-center justify-center mx-auto mb-4">
              <Heart className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[#5E121B]">Your wishlist is empty</h2>
            <p className="text-sm text-[#7A5C38] mt-2 mb-6">
              Tap the heart icon on any fragrance to save it here for later.
            </p>
            <Link href="/collection">
              <Button className="bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] px-8 h-11 font-semibold">
                <Sparkles className="w-4 h-4 mr-2" /> Continue Shopping
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {hydratedEntries.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-[#E6DAC4] shadow-sm overflow-hidden flex flex-col justify-between transition-all hover:shadow-md"
              >
                <div>
                  <Link
                    href={`/products/${item.id}`}
                    className="relative block aspect-square bg-[#FAF6EE] border-b border-[#E6DAC4] overflow-hidden"
                  >
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="transition-transform duration-300 hover:scale-[1.03]"
                    />
                  </Link>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold uppercase tracking-wider text-[#7A5C38]">
                        {item.category}
                        {item.subcategory ? ` · ${item.subcategory}` : ''}
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          item.inStock ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {item.inStock ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </div>

                    <Link href={`/products/${item.id}`} className="block">
                      <h2 className="text-sm sm:text-base font-semibold text-[#2D1410] line-clamp-2 hover:text-[#5E121B]">
                        {item.name}
                      </h2>
                    </Link>

                    <div className="flex items-baseline gap-2">
                      <p className="text-lg font-bold text-[#5E121B] tabular-nums">
                        ₹{item.price}
                      </p>
                      {item.originalPrice > item.price && (
                        <span className="text-xs text-[#7A5C38] line-through tabular-nums">
                          ₹{item.originalPrice}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 pt-0 space-y-2">
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      disabled={!item.inStock}
                      onClick={() =>
                        addToCart({
                          id: item.id,
                          name: item.name,
                          price: item.price,
                          image: item.image,
                        })
                      }
                      className="flex-1 h-11 bg-[#5E121B] hover:bg-[#450B12] text-[#FAF6EE] text-xs font-semibold cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 mr-1.5" /> Add to Cart
                    </Button>

                    <Link href={`/products/${item.id}`}>
                      <Button
                        type="button"
                        variant="outline"
                        title={`View ${item.name}`}
                        aria-label={`View ${item.name}`}
                        className="h-11 px-3 border-[#E6DAC4] text-[#5E121B] hover:bg-[#FAF6EE] gap-1.5 text-xs font-semibold"
                      >
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>View</span>
                      </Button>
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeWishlistItem(item.id)}
                    aria-label={`Remove ${item.name} from wishlist`}
                    className="w-full h-11 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove from Wishlist</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}

export default function WishlistPage() {
  return (
    <ClientStateProvider>
      <WishlistContent />
    </ClientStateProvider>
  )
}
