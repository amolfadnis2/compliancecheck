'use client'

import { MapPin } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PTReference, GSTRate } from '@/types/auto-dealer'

interface StateAnnexureProps {
  ptStates: PTReference[]
  gstRates: GSTRate[]
}

export function StateAnnexure({ ptStates, gstRates }: StateAnnexureProps) {
  return (
    <div className="space-y-6">
      {/* Professional Tax slabs */}
      {ptStates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Professional Tax Slabs — Your States
            </CardTitle>
            <p className="text-xs text-gray-500">States revise these slabs from time to time. Confirm with the state authority before you deduct.</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {ptStates.map(({ stateCode, stateName, status, slabs, effectiveDate }) => status !== 'applies' ? (
                <div key={stateCode} className="text-sm text-gray-700">
                  <strong>{stateName}</strong>:{' '}
                  {status === 'none'
                    ? 'Professional Tax does not apply.'
                    : 'Professional Tax may apply. Check the current slab with the state authority.'}
                </div>
              ) : (
                <div key={stateCode}>
                  <h4 className="text-sm font-semibold text-gray-800 mb-2">{stateName}</h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm" aria-label={`PT slabs for ${stateName}`}>
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Salary</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Tax</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {slabs.map((slab) => (
                          <tr key={slab.salary} className="hover:bg-gray-50">
                            <td className="px-3 py-2 text-gray-700">{slab.salary}</td>
                            <td className="px-3 py-2 font-medium text-gray-900">{slab.tax}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {effectiveDate && <p className="text-xs text-gray-500 mt-1">In force from {effectiveDate}</p>}
                </div>
              ))}
              <p className="text-xs text-gray-500">
                Shops &amp; Establishments rules (registration deadline, working hours, night work for women) also differ by state. Check them with each state&apos;s labour department.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* GST rates */}
      {gstRates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              GST 2.0 Rates — Vehicle Categories
            </CardTitle>
            <p className="text-xs text-gray-500">Effective 22 Sep 2025 | Source: PIB PRID 2164587, 56th GST Council</p>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm" aria-label="GST rates by vehicle category">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">Category</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-600 uppercase">HSN</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-600 uppercase">GST (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {gstRates.map((rate, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-gray-800">{rate.description}</td>
                      <td className="px-3 py-2 text-gray-500 font-mono text-xs">{rate.hsn}</td>
                      <td className="px-3 py-2 text-right font-semibold text-gray-900">{rate.totalRate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-amber-700 mt-3">
              * FADA litigation on transitional cess credit under GST 2.0 is ongoing. Consult CA for ITC position.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
