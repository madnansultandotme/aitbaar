package digital.zeppelinlabs.aitbaar

import android.app.Application
import digital.zeppelinlabs.aitbaar.data.local.AitbaarDatabase
import digital.zeppelinlabs.aitbaar.data.local.SessionStore
import digital.zeppelinlabs.aitbaar.data.repository.AitbaarRepository
import digital.zeppelinlabs.aitbaar.data.repository.OfflineSyncRepository
import digital.zeppelinlabs.aitbaar.util.ConnectivityObserver

class AitbaarApplication : Application() {
    lateinit var repository: AitbaarRepository
        private set
    lateinit var offlineSyncRepository: OfflineSyncRepository
        private set
    lateinit var connectivityObserver: ConnectivityObserver
        private set

    override fun onCreate() {
        super.onCreate()
        val db = AitbaarDatabase.getInstance(this)
        val session = SessionStore(this)
        repository = AitbaarRepository(db.dao(), session)
        offlineSyncRepository = OfflineSyncRepository(db.offlineSyncDao())
        connectivityObserver = ConnectivityObserver(this)
    }
}
