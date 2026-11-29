import { ClusterHubPage, clusterHubMetadata } from '@/components/blog/ClusterHubPage'

export const metadata = clusterHubMetadata('food-business')

export default function Page() {
  return <ClusterHubPage hubKey="food-business" />
}
