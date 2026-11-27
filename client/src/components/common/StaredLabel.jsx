import { Label } from '@/components/ui/label'

const StaredLabel = ({label, field= null}) => {
  return (
    <Label htmlFor={field ?? label.toLowerCase()} className="flex mb-2">{label}<span className="text-red-600 ml-0.5">*</span></Label>
  )
}

export default StaredLabel