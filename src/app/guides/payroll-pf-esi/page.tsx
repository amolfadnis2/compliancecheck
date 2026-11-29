import { ClusterHubPage, clusterHubMetadata } from '@/components/blog/ClusterHubPage'

export const metadata = clusterHubMetadata('payroll-pf-esi')

export default function Page() {
  return <ClusterHubPage hubKey="payroll-pf-esi" />
}
