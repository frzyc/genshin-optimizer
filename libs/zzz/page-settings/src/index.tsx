import { LocalStorageUsageCard } from '@genshin-optimizer/common/react-util'
import { CardThemed } from '@genshin-optimizer/common/ui'
import { DatabaseCard, ZenlessDriveBackupCard } from '@genshin-optimizer/zzz/ui'
import { Box, CardContent } from '@mui/material'

export default function PageSettings() {
  return (
    <CardThemed sx={{ my: 1 }}>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          <LocalStorageUsageCard />
          <ZenlessDriveBackupCard />
        </Box>
        <DatabaseCard />
      </CardContent>
    </CardThemed>
  )
}
