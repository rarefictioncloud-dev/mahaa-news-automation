import FlowWatch from '../../components/news/FlowWatch'

// Input manager only watches. No approvals.
export default function InputDashboard() {
  return <FlowWatch title="Input Coordination" show={['received', 'forwarded', 'notSelected', 'waiting']} />
}