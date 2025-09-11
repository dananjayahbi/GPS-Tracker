'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

// Navigation configuration
const navigationGroups = [
  {
    title: '',
    items: [
      {
        name: 'Dashboard',
        href: '/dashboard',
        icon: '/images/component_icons/side_nav/home.svg'
      }
    ]
  },
  {
    title: 'BUSINESSES',
    items: [
      {
        name: 'All Businesses',
        href: '/businesses/all_businesses',
        icon: '/images/component_icons/side_nav/All Businesses.svg'
      },
      {
        name: 'Add New Business',
        href: '/businesses/add',
        icon: '/images/component_icons/side_nav/AddNewBusinesses.svg'
      },
      {
        name: 'Flagged/Suspended',
        href: '/businesses/flagged',
        icon: '/images/component_icons/side_nav/FlaggedSuspended.svg'
      },
      {
        name: 'License Details',
        href: '/businesses/license_details',
        icon: '/images/component_icons/side_nav/LicenceDetails.svg'
      }
    ]
  },
  {
    title: 'BILLING & REVENUE',
    items: [
      {
        name: 'Overview',
        href: '/billing_revenue/overview',
        icon: '/images/component_icons/side_nav/Overview.svg'
      },
      {
        name: 'MRR & Trails',
        href: '/billing_revenue/mrr_trails',
        icon: '/images/component_icons/side_nav/MRRTrails.svg'
      },
      {
        name: 'Overage Revenue',
        href: '/billing_revenue/overage_revenue',
        icon: '/images/component_icons/side_nav/OverageRevenue.svg'
      },
      {
        name: 'Plan Change History',
        href: '/billing_revenue/history',
        icon: '/images/component_icons/side_nav/PlanChangeHistory.svg'
      },
      {
        name: 'Usage Trends',
        href: '/billing_revenue/usage_trends',
        icon: '/images/component_icons/side_nav/UsageTrends.svg'
      }
    ]
  },
  {
    title: 'COMPLIANCE',
    items: [
      {
        name: 'GEOIP Violations',
        href: '/compliance/geoviolance',
        icon: '/images/component_icons/side_nav/GEOIPViolations.svg'
      },
      {
        name: 'Risk Scores',
        href: '/compliance/risk_scores',
        icon: '/images/component_icons/side_nav/RiskScores.svg'
      },
      {
        name: 'Violation History',
        href: '/compliance/violation_history',
        icon: '/images/component_icons/side_nav/ViolationHistory.svg'
      },
      {
        name: 'Limit Enforcement Logs',
        href: '/compliance/logs',
        icon: '/images/component_icons/side_nav/LimitEnforcementLogs.svg'
      }
    ]
  },
  {
    title: 'ADMIN LOGS',
    items: [
      {
        name: 'Vendor Additions',
        href: '/admin_logs/vendor_additions',
        icon: '/images/component_icons/side_nav/VendorAdditions.svg'
      },
      {
        name: 'Overrides & Bypasses',
        href: '/admin_logs/overpass_bypass',
        icon: '/images/component_icons/side_nav/Overrides&Bypasses.svg'
      },
      {
        name: 'Impersonation Logs',
        href: '/admin_logs/impression_logs',
        icon: '/images/component_icons/side_nav/ImplementationLogs.svg'
      }
    ]
  },
  {
    title: 'CONTROLS & TOOLS',
    items: [
      {
        name: 'Suspend/Revoke License',
        href: '/control_tools/licence_management',
        icon: '/images/component_icons/side_nav/SuspendRevokeLicence.svg'
      },
      {
        name: 'Alert Configuration',
        href: '/control_tools/alert_configuration',
        icon: '/images/component_icons/side_nav/AlertConfiguration.svg'
      },
      {
        name: 'Export Logs & Data',
        href: '/control_tools/export_data',
        icon: '/images/component_icons/side_nav/ExportLogs&Data.svg'
      },
      {
        name: 'Impersonate Admin',
        href: '/control_tools/impersonate_admin',
        icon: '/images/component_icons/side_nav/ImpersonateAdmin.svg'
      }
    ]
  }
]

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileToggle }) {
  const pathname = usePathname()

  const isActiveRoute = (href) => {
    return pathname === href || pathname.startsWith(href + '/')
  }

  return (
    <>
      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-transparent backdrop-blur-xs z-40 lg:hidden"
          onClick={onMobileToggle}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed lg:relative
        top-0 left-0
        bg-white 
        transition-all duration-300 
        z-50 lg:z-10 
        h-full 
        flex flex-col
        ${collapsed ? 'w-24' : 'w-[200px] md:w-[250px]'}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Mobile Header */}
        <div className="lg:hidden border-b border-[#E5E9F0] p-3 md:p-4 flex items-center justify-between">
          <div className="flex items-center justify-center">
            <img
              src="/images/component_icons/header/header_logo.png"
              alt="BVS Admin"
              className="w-auto md:w-auto h-6 md:h-8"
            />
          </div>
          <button
            onClick={onMobileToggle}
            className="p-1.5 md:p-2 hover:bg-[#F5F7FA] rounded-lg transition-colors"
          >
            <svg className="w-5 md:w-6 h-5 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Navigation - Scrollable area */}
        <div className="flex-1 overflow-y-auto border-r border-[#E5E9F0]">
          <nav className="p-3 md:p-4">
            {navigationGroups.map((group, groupIndex) => (
              <div key={groupIndex} className="mb-4 md:mb-6">
                {group.title && !collapsed && (
                  <h3 className="text-xs font-semibold text-[#8A94AD] uppercase tracking-wider mb-2 md:mb-3 px-2">
                    {group.title}
                  </h3>
                )}
                <ul className="space-y-1">
                  {group.items.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <Link
                        href={item.href}
                        className={`flex items-center rounded-lg text-xs md:text-sm font-medium transition-colors ${
                          collapsed 
                            ? 'justify-center p-2 md:p-3' 
                            : 'gap-2 md:gap-3 px-2 md:px-3 py-1.5 md:py-2'
                        } ${
                          isActiveRoute(item.href)
                            ? 'bg-[#5C4099] text-white'
                            : 'text-[#525B75] hover:bg-[#F5F7FA] hover:text-[#141824]'
                        }`}
                        title={collapsed ? item.name : undefined}
                        onClick={() => {
                          if (mobileOpen) onMobileToggle()
                        }}
                      >
                        <img
                          src={item.icon}
                          alt={item.name}
                          className={`flex-shrink-0 object-contain ${
                            collapsed 
                              ? 'w-5 md:w-6 h-5 md:h-6 min-w-[20px] md:min-w-[24px] min-h-[20px] md:min-h-[24px]' 
                              : 'w-4 md:w-5 h-4 md:h-5'
                          } ${
                            isActiveRoute(item.href) ? 'brightness-0 invert' : ''
                          }`}
                        />
                        {!collapsed && (
                          <span className="truncate">{item.name}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Collapse Button - Hidden on mobile */}
        <div className="hidden lg:block border-t border-r border-[#E5E9F0] p-4">
          <button
            onClick={onToggle}
            className={`w-full flex items-center rounded-lg hover:bg-[#F5F7FA] transition-colors text-[#525B75] ${
              collapsed ? 'justify-center p-3' : 'justify-center gap-3 px-3 py-2'
            }`}
            title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            <img
              src="/images/component_icons/side_nav/CollapsedView.svg"
              alt="Toggle Sidebar"
              className={`transition-transform duration-300 object-contain ${
                collapsed ? 'rotate-180 w-5 h-5 min-w-[20px] min-h-[20px]' : 'w-4 h-4'
              }`}
            />
            {!collapsed && (
              <span className="text-sm font-medium">Collapse</span>
            )}
          </button>
        </div>
      </div>
    </>
  )
}
